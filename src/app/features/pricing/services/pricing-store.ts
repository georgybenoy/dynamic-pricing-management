import { computed, inject, Injectable, signal } from '@angular/core';
import {
  AdditionalChargeItem,
  AdditionalChargeSection,
  AdditionalChargeTierRow,
  PricingCellValue,
  PricingSection,
  RawPricingPayload,
  SizeBasedPricingSection,
  TransformedPricingDocument,
} from '../../../core/models/pricing.models';
import { PricingDataService } from '../../../core/services/pricing-data.service';
import {
  exportPricingDocument,
  transformPricingPayload,
} from '../../../core/utils/pricing-transformer';

export type AdditionalChargeUpdate =
  | { readonly kind: 'fixed_price'; readonly price: PricingCellValue }
  | { readonly kind: 'percentage'; readonly percentage: PricingCellValue }
  | {
      readonly kind: 'threshold';
      readonly field: 'over' | 'every' | 'price';
      readonly value: PricingCellValue;
    }
  | {
      readonly kind: 'tier_row';
      readonly tierIndex: number;
      readonly field: 'sizeTier' | 'value';
      readonly value: PricingCellValue;
    };

function cloneRawPayload<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function suggestNextNumericValue(values: readonly PricingCellValue[], step: number, fallback: number): number {
  const numericValues = values.filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  if (numericValues.length === 0) {
    return fallback;
  }
  const maxVal = Math.max(...numericValues);
  return Number((maxVal + step).toFixed(2));
}

@Injectable({
  providedIn: 'root',
})
export class PricingStore {
  private readonly dataService = inject(PricingDataService);

  private readonly originalRaw = signal<RawPricingPayload | null>(null);
  private readonly documentState = signal<TransformedPricingDocument | null>(null);
  private readonly baselineExportSnapshot = signal<string>('');
  private readonly invalidFieldIds = signal<ReadonlySet<string>>(new Set());

  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly lastActionNotice = signal<string | null>(null);
  readonly resetEpoch = signal<number>(0);

  readonly sections = computed<readonly PricingSection[]>(
    () => this.documentState()?.sections ?? [],
  );

  readonly globalWarnings = computed<readonly string[]>(
    () => this.documentState()?.globalWarnings ?? [],
  );

  readonly hasData = computed<boolean>(() => this.documentState() !== null);

  readonly exportedPayload = computed<RawPricingPayload | null>(() => {
    const doc = this.documentState();
    return doc ? exportPricingDocument(doc) : null;
  });

  readonly isDirty = computed<boolean>(() => {
    const exported = this.exportedPayload();
    if (!exported) {
      return false;
    }
    return JSON.stringify(exported) !== this.baselineExportSnapshot();
  });

  readonly invalidFieldCount = computed<number>(() => this.invalidFieldIds().size);

  readonly sectionWarnings = computed<readonly string[]>(() => {
    const warnings: string[] = [...this.globalWarnings()];
    for (const section of this.sections()) {
      if (section.kind === 'flat' || section.kind === 'size_based') {
        warnings.push(...section.warnings);
      }
      if (section.kind === 'size_based' && section.additionalCharges) {
        for (const item of section.additionalCharges.items) {
          if (item.kind === 'tier_price' || item.kind === 'tier_percentage') {
            warnings.push(...item.warnings);
          }
        }
      }
      if (section.kind === 'additional_charge') {
        for (const item of section.items) {
          if (item.kind === 'tier_price' || item.kind === 'tier_percentage') {
            warnings.push(...item.warnings);
          }
        }
      }
    }
    return warnings;
  });

  readonly summaryStats = computed(() => {
    const allSections = this.sections();
    let flatTables = 0;
    let totalFlatColumns = 0;
    let sizeRows = 0;
    let additionalChargeCount = 0;

    for (const section of allSections) {
      if (section.kind === 'flat') {
        flatTables += 1;
        totalFlatColumns += section.columns.length;
      } else if (section.kind === 'size_based') {
        sizeRows += section.sizeRows.length;
        additionalChargeCount += section.additionalCharges?.items.length ?? 0;
      } else if (section.kind === 'additional_charge') {
        additionalChargeCount += section.items.length;
      }
    }

    return {
      totalSections: allSections.length,
      expandedSections: allSections.filter((s) => s.expanded).length,
      flatTables,
      totalFlatColumns,
      sizeRows,
      additionalChargeCount,
    };
  });

  initialize(): void {
    if (this.loading() || this.hasData()) {
      return;
    }
    this.loading.set(true);
    this.loadError.set(null);

    try {
      const raw = this.dataService.getPricingData();
      this.loadFromRaw(raw);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to load pricing.json data.';
      this.loadError.set(message);
    } finally {
      this.loading.set(false);
    }
  }

  loadFromRaw(raw: RawPricingPayload): void {
    const cloned = cloneRawPayload(raw);
    const transformed = transformPricingPayload(cloned);
    this.originalRaw.set(cloned);
    this.documentState.set(transformed);
    this.baselineExportSnapshot.set(JSON.stringify(exportPricingDocument(transformed)));
    this.invalidFieldIds.set(new Set());
    this.resetEpoch.update((n) => n + 1);
    this.loadError.set(null);
  }

  setFieldValidity(fieldId: string, valid: boolean): void {
    if (!fieldId) {
      return;
    }
    this.invalidFieldIds.update((prev) => {
      const hasField = prev.has(fieldId);
      if (valid && !hasField) {
        return prev;
      }
      if (!valid && hasField) {
        return prev;
      }
      const next = new Set(prev);
      if (valid) {
        next.delete(fieldId);
      } else {
        next.add(fieldId);
      }
      return next;
    });
  }

  clearNotice(): void {
    this.lastActionNotice.set(null);
  }

  toggleSection(sectionKey: string): void {
    let collapsed = false;
    this.updateSection(sectionKey, (section) => {
      collapsed = section.expanded;
      return {
        ...section,
        expanded: !section.expanded,
      };
    });
    if (collapsed) {
      this.clearInvalidFieldsMatching(`${sectionKey}:`);
    }
  }

  setAllExpanded(expanded: boolean): void {
    this.documentState.update((doc) => {
      if (!doc) {
        return doc;
      }
      return {
        ...doc,
        sections: doc.sections.map((section) => ({
          ...section,
          expanded,
        })),
      };
    });
    if (!expanded) {
      this.invalidFieldIds.set(new Set());
    }
  }

  updateItemTier(sectionKey: string, columnIndex: number, value: PricingCellValue): void {
    this.updateSection(sectionKey, (section) => {
      if (section.kind === 'flat') {
        if (columnIndex < 0 || columnIndex >= section.columns.length) {
          return section;
        }
        return {
          ...section,
          columns: section.columns.map((col, idx) =>
            idx === columnIndex ? { ...col, itemTier: value } : col,
          ),
        };
      }
      if (section.kind === 'size_based') {
        if (columnIndex < 0 || columnIndex >= section.itemTierColumns.length) {
          return section;
        }
        return {
          ...section,
          itemTierColumns: section.itemTierColumns.map((col, idx) =>
            idx === columnIndex ? { ...col, itemTier: value } : col,
          ),
        };
      }
      return section;
    });
  }

  updatePrice(
    sectionKey: string,
    columnIndex: number,
    value: PricingCellValue,
    rowIndex?: number,
  ): void {
    this.updateSection(sectionKey, (section) => {
      if (section.kind === 'flat') {
        if (columnIndex < 0 || columnIndex >= section.columns.length) {
          return section;
        }
        return {
          ...section,
          columns: section.columns.map((col, idx) =>
            idx === columnIndex ? { ...col, price: value } : col,
          ),
        };
      }
      if (section.kind === 'size_based' && rowIndex !== undefined) {
        if (
          rowIndex < 0 ||
          rowIndex >= section.sizeRows.length ||
          columnIndex < 0 ||
          columnIndex >= section.itemTierColumns.length
        ) {
          return section;
        }
        return {
          ...section,
          sizeRows: section.sizeRows.map((row, rIdx) =>
            rIdx === rowIndex
              ? {
                  ...row,
                  prices: row.prices.map((cell, cIdx) =>
                    cIdx === columnIndex ? value : cell,
                  ),
                }
              : row,
          ),
        };
      }
      return section;
    });
  }

  addPricingColumn(
    sectionKey: string,
    defaultTier?: PricingCellValue,
    defaultPrice: PricingCellValue = 0,
  ): void {
    const uid = `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.updateSection(sectionKey, (section) => {
      if (section.kind === 'flat') {
        const nextTier =
          defaultTier !== undefined
            ? defaultTier
            : suggestNextNumericValue(
                section.columns.map((c) => c.itemTier),
                1,
                1,
              );
        return {
          ...section,
          columns: [
            ...section.columns,
            {
              id: `${sectionKey}-${uid}`,
              itemTier: nextTier,
              price: defaultPrice,
            },
          ],
        };
      }
      if (section.kind === 'size_based') {
        const nextTier =
          defaultTier !== undefined
            ? defaultTier
            : suggestNextNumericValue(
                section.itemTierColumns.map((c) => c.itemTier),
                1,
                1,
              );
        return {
          ...section,
          itemTierColumns: [
            ...section.itemTierColumns,
            {
              id: `${sectionKey}-${uid}`,
              itemTier: nextTier,
            },
          ],
          sizeRows: section.sizeRows.map((row) => ({
            ...row,
            prices: [...row.prices, defaultPrice],
          })),
        };
      }
      return section;
    });
  }

  removePricingColumn(sectionKey: string, columnIndex: number): void {
    let removedId: string | null = null;
    this.updateSection(sectionKey, (section) => {
      if (section.kind === 'flat') {
        if (columnIndex < 0 || columnIndex >= section.columns.length) {
          return section;
        }
        removedId = section.columns[columnIndex]?.id ?? null;
        return {
          ...section,
          columns: section.columns.filter((_, idx) => idx !== columnIndex),
        };
      }
      if (section.kind === 'size_based') {
        if (columnIndex < 0 || columnIndex >= section.itemTierColumns.length) {
          return section;
        }
        removedId = section.itemTierColumns[columnIndex]?.id ?? null;
        return {
          ...section,
          itemTierColumns: section.itemTierColumns.filter((_, idx) => idx !== columnIndex),
          sizeRows: section.sizeRows.map((row) => ({
            ...row,
            prices: row.prices.filter((_, idx) => idx !== columnIndex),
          })),
        };
      }
      return section;
    });
    if (removedId) {
      this.clearInvalidFieldsMatching(removedId);
    }
  }

  updateDiscount(sectionKey: string, value: PricingCellValue): void {
    this.updateSection(sectionKey, (section) => {
      if (section.kind === 'flat' || section.kind === 'size_based') {
        return {
          ...section,
          discount: value,
        };
      }
      return section;
    });
  }

  updateSizeTier(sectionKey: string, rowIndex: number, value: PricingCellValue): void {
    this.updateSection(sectionKey, (section) => {
      if (section.kind !== 'size_based') {
        return section;
      }
      if (rowIndex < 0 || rowIndex >= section.sizeRows.length) {
        return section;
      }
      return {
        ...section,
        sizeRows: section.sizeRows.map((row, idx) =>
          idx === rowIndex ? { ...row, size: value } : row,
        ),
      };
    });
  }

  addSizeRow(sectionKey: string, defaultSize?: PricingCellValue, defaultPrice: PricingCellValue = 0): void {
    const uid = `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.updateSection(sectionKey, (section) => {
      if (section.kind !== 'size_based') {
        return section;
      }
      const nextSize =
        defaultSize !== undefined
          ? defaultSize
          : suggestNextNumericValue(
              section.sizeRows.map((r) => r.size),
              0.5,
              2,
            );
      return {
        ...section,
        sizeRows: [
          ...section.sizeRows,
          {
            id: `${sectionKey}-${uid}`,
            size: nextSize,
            prices: section.itemTierColumns.map(() => defaultPrice),
          },
        ],
      };
    });
  }

  removeSizeRow(sectionKey: string, rowIndex: number): void {
    let removedId: string | null = null;
    this.updateSection(sectionKey, (section) => {
      if (section.kind !== 'size_based') {
        return section;
      }
      if (rowIndex < 0 || rowIndex >= section.sizeRows.length) {
        return section;
      }
      removedId = section.sizeRows[rowIndex]?.id ?? null;
      return {
        ...section,
        sizeRows: section.sizeRows.filter((_, idx) => idx !== rowIndex),
      };
    });
    if (removedId) {
      this.clearInvalidFieldsMatching(removedId);
    }
  }

  updateAdditionalCharge(
    sectionKey: string,
    chargeKey: string,
    update: AdditionalChargeUpdate,
  ): void {
    this.updateAdditionalChargeContainer(sectionKey, (container) => ({
      ...container,
      items: container.items.map((item) =>
        item.key === chargeKey ? this.applyChargeUpdate(item, update) : item,
      ),
    }));
  }

  addAdditionalChargeTier(sectionKey: string, chargeKey: string): void {
    const uid = `tier-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.updateAdditionalChargeContainer(sectionKey, (container) => ({
      ...container,
      items: container.items.map((item) => {
        if (item.key !== chargeKey) {
          return item;
        }
        if (item.kind !== 'tier_price' && item.kind !== 'tier_percentage') {
          return item;
        }
        const nextSize = suggestNextNumericValue(
          item.tiers.map((t) => t.sizeTier),
          10,
          10,
        );
        const nextTier: AdditionalChargeTierRow = {
          id: `${chargeKey}-${uid}`,
          sizeTier: nextSize,
          value: 0,
        };
        return {
          ...item,
          tiers: [...item.tiers, nextTier],
        };
      }),
    }));
  }

  removeAdditionalChargeTier(
    sectionKey: string,
    chargeKey: string,
    tierIndex: number,
  ): void {
    let removedId: string | null = null;
    this.updateAdditionalChargeContainer(sectionKey, (container) => ({
      ...container,
      items: container.items.map((item) => {
        if (item.key !== chargeKey) {
          return item;
        }
        if (item.kind !== 'tier_price' && item.kind !== 'tier_percentage') {
          return item;
        }
        if (tierIndex < 0 || tierIndex >= item.tiers.length) {
          return item;
        }
        removedId = item.tiers[tierIndex]?.id ?? null;
        return {
          ...item,
          tiers: item.tiers.filter((_, idx) => idx !== tierIndex),
        };
      }),
    }));
    if (removedId) {
      this.clearInvalidFieldsMatching(removedId);
    }
  }

  resetPricing(): void {
    const raw = this.originalRaw();
    if (!raw) {
      return;
    }
    const previousExpansion = new Map<string, boolean>();
    for (const section of this.sections()) {
      previousExpansion.set(section.key, section.expanded);
    }

    const cloned = cloneRawPayload(raw);
    const transformed = transformPricingPayload(cloned);
    const restoredSections = transformed.sections.map((section) => ({
      ...section,
      expanded: previousExpansion.get(section.key) ?? section.expanded,
    }));

    this.documentState.set({
      ...transformed,
      sections: restoredSections,
    });
    this.invalidFieldIds.set(new Set());
    this.resetEpoch.update((n) => n + 1);
    this.lastActionNotice.set('Pricing data reset to original JSON.');
  }

  private clearInvalidFieldsMatching(fragment: string): void {
    this.invalidFieldIds.update((prev) => {
      if (prev.size === 0) {
        return prev;
      }
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (id.includes(fragment)) {
          changed = true;
        } else {
          next.add(id);
        }
      }
      return changed ? next : prev;
    });
  }

  exportPricingJson(pretty = true): string | null {
    const payload = this.exportedPayload();
    if (!payload) {
      return null;
    }
    return pretty ? JSON.stringify(payload, null, 4) : JSON.stringify(payload);
  }

  private updateSection(
    sectionKey: string,
    updater: (section: PricingSection) => PricingSection,
  ): void {
    this.documentState.update((doc) => {
      if (!doc) {
        return doc;
      }
      let changed = false;
      const nextSections = doc.sections.map((section) => {
        if (section.key !== sectionKey) {
          return section;
        }
        const updated = updater(section);
        if (updated !== section) {
          changed = true;
        }
        return updated;
      });
      return changed ? { ...doc, sections: nextSections } : doc;
    });
  }

  private updateAdditionalChargeContainer(
    sectionKey: string,
    updater: (container: AdditionalChargeSection) => AdditionalChargeSection,
  ): void {
    this.updateSection(sectionKey, (section) => {
      if (section.kind === 'additional_charge') {
        return updater(section);
      }
      if (section.kind === 'size_based' && section.additionalCharges) {
        const sizeSection: SizeBasedPricingSection = section;
        return {
          ...sizeSection,
          additionalCharges: updater(section.additionalCharges),
        };
      }
      return section;
    });
  }

  private applyChargeUpdate(
    item: AdditionalChargeItem,
    update: AdditionalChargeUpdate,
  ): AdditionalChargeItem {
    if (item.kind === 'fixed_price' && update.kind === 'fixed_price') {
      return { ...item, price: update.price };
    }
    if (item.kind === 'percentage' && update.kind === 'percentage') {
      return { ...item, percentage: update.percentage };
    }
    if (item.kind === 'threshold' && update.kind === 'threshold') {
      if (update.field === 'over') {
        return { ...item, over: update.value };
      }
      if (update.field === 'every') {
        return { ...item, every: update.value };
      }
      return { ...item, price: update.value };
    }
    if (
      (item.kind === 'tier_price' || item.kind === 'tier_percentage') &&
      update.kind === 'tier_row'
    ) {
      if (update.tierIndex < 0 || update.tierIndex >= item.tiers.length) {
        return item;
      }
      return {
        ...item,
        tiers: item.tiers.map((tier, idx) =>
          idx === update.tierIndex
            ? {
                ...tier,
                [update.field]: update.value,
              }
            : tier,
        ),
      };
    }
    return item;
  }
}
