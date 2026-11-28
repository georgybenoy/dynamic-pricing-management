import {
  AdditionalChargeItem,
  AdditionalChargeSection,
  AdditionalChargeTierRow,
  FlatPricingColumn,
  FlatPricingSection,
  PricingCellValue,
  PricingSection,
  RawPricingPayload,
  SizeBasedPricingSection,
  SizeColumnHeader,
  SizePricingRow,
  TransformedPricingDocument,
  UnsupportedPricingSection,
} from '../models/pricing.models';

const PREFERRED_SECTION_ORDER: readonly string[] = [
  'default',
  'inserts',
  'fr',
  'additional_charge',
];

const INITIALLY_EXPANDED_SECTIONS = new Set<string>(['default', 'additional_charge']);

const PREFERRED_CHARGE_DISPLAY_ORDER: readonly string[] = [
  'blunt_corners',
  'square_corners',
  'irregular_shape',
  'metallic_merrow',
  'metallic_thread',
  'sharp_round_corners',
  'metallic_merrow_thread',
  'velcro_one_side',
  'velcro_two_side',
  'pressure_sensitive',
  'stitch_overcharge',
  'no_of_color_overcharge',
  'size',
];

let idSequence = 0;
function nextUid(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${idSequence}`;
}

export function resetTransformerIdSequence(): void {
  idSequence = 0;
}

export function formatSectionHeaderLabel(key: string): string {
  return key.replace(/_/g, ' ').trim().toUpperCase();
}

export function formatChargeLabel(key: string): string {
  return key
    .split('_')
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCellValue(value: unknown): PricingCellValue {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value);
}

function extractExtraFields(
  record: Record<string, unknown>,
  knownKeys: ReadonlySet<string>,
): Record<string, unknown> {
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!knownKeys.has(key)) {
      extras[key] = structuredCloneSafe(value);
    }
  }
  return extras;
}

function structuredCloneSafe<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => structuredCloneSafe(item)) as unknown as T;
  }
  const cloned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    cloned[k] = structuredCloneSafe(v);
  }
  return cloned as T;
}

function orderKeys(keys: readonly string[], preferredOrder: readonly string[]): string[] {
  const rank = new Map<string, number>();
  preferredOrder.forEach((key, index) => rank.set(key, index));

  return [...keys].sort((a, b) => {
    const rankA = rank.get(a);
    const rankB = rank.get(b);
    if (rankA !== undefined && rankB !== undefined) {
      return rankA - rankB;
    }
    if (rankA !== undefined) {
      return -1;
    }
    if (rankB !== undefined) {
      return 1;
    }
    return 0;
  });
}

function isAdditionalChargeContainer(key: string, record: Record<string, unknown>): boolean {
  if (key === 'additional_charge') {
    return true;
  }
  if ('item_tier' in record || 'size_tier' in record || 'price' in record) {
    return false;
  }
  const values = Object.values(record);
  if (values.length === 0) {
    return false;
  }
  return values.every(
    (entry) =>
      isPlainRecord(entry) &&
      ('price' in entry ||
        'percentage' in entry ||
        'size_tier' in entry ||
        'over' in entry ||
        'every' in entry),
  );
}

function isSizeBasedConfig(record: Record<string, unknown>): boolean {
  if (!Array.isArray(record['size_tier'])) {
    return false;
  }
  if (record['size_tier'].length > 0) {
    return isPlainRecord(record['size_tier'][0]);
  }
  return !('price' in record);
}

function isFlatPricingConfig(record: Record<string, unknown>): boolean {
  return (
    Array.isArray(record['item_tier']) ||
    Array.isArray(record['price']) ||
    ('discount' in record && !isSizeBasedConfig(record))
  );
}

function transformFlatSection(
  key: string,
  record: Record<string, unknown>,
): FlatPricingSection {
  const warnings: string[] = [];
  const rawItemTiers = Array.isArray(record['item_tier']) ? record['item_tier'] : [];
  const rawPrices = Array.isArray(record['price']) ? record['price'] : [];

  if (!Array.isArray(record['item_tier']) && 'item_tier' in record) {
    warnings.push(`"${key}.item_tier" is not an array; initialized empty.`);
  }
  if (!Array.isArray(record['price']) && 'price' in record) {
    warnings.push(`"${key}.price" is not an array; initialized empty.`);
  }
  if (rawItemTiers.length !== rawPrices.length) {
    warnings.push(
      `Aligned unequal array lengths (item_tier: ${rawItemTiers.length}, price: ${rawPrices.length}).`,
    );
  }

  const columnCount = Math.max(rawItemTiers.length, rawPrices.length);
  const columns: FlatPricingColumn[] = [];
  for (let i = 0; i < columnCount; i++) {
    columns.push({
      id: nextUid(`${key}-col`),
      itemTier: i < rawItemTiers.length ? normalizeCellValue(rawItemTiers[i]) : null,
      price: i < rawPrices.length ? normalizeCellValue(rawPrices[i]) : null,
    });
  }

  const knownKeys = new Set(['discount', 'item_tier', 'price']);
  return {
    kind: 'flat',
    key,
    label: formatSectionHeaderLabel(key),
    expanded: INITIALLY_EXPANDED_SECTIONS.has(key),
    discount: 'discount' in record ? normalizeCellValue(record['discount']) : null,
    columns,
    extraFields: extractExtraFields(record, knownKeys),
    warnings,
  };
}

function transformAdditionalChargeItem(
  key: string,
  rawValue: unknown,
): AdditionalChargeItem {
  const id = nextUid(`charge-${key}`);
  const label = formatChargeLabel(key);

  if (!isPlainRecord(rawValue)) {
    return {
      kind: 'unsupported',
      id,
      key,
      label,
      extraFields: {},
      rawValue: structuredCloneSafe(rawValue),
      entries: [{ key: 'value', displayValue: String(rawValue) }],
    };
  }

  const hasSizeTier = Array.isArray(rawValue['size_tier']);
  const hasPriceArray = Array.isArray(rawValue['price']);
  const hasPercentageArray = Array.isArray(rawValue['percentage']);
  const hasOver = 'over' in rawValue;
  const hasEvery = 'every' in rawValue;
  const hasPrice = 'price' in rawValue;
  const hasPercentage = 'percentage' in rawValue;

  // Tier-based price: { size_tier: [...], price: [...] }
  if (hasSizeTier && hasPriceArray) {
    const sizeTiers = rawValue['size_tier'] as unknown[];
    const prices = rawValue['price'] as unknown[];
    const warnings: string[] = [];
    if (sizeTiers.length !== prices.length) {
      warnings.push(
        `Aligned unequal tier lengths (size_tier: ${sizeTiers.length}, price: ${prices.length}).`,
      );
    }
    const len = Math.max(sizeTiers.length, prices.length);
    const tiers: AdditionalChargeTierRow[] = [];
    for (let i = 0; i < len; i++) {
      tiers.push({
        id: nextUid(`tier-${key}`),
        sizeTier: i < sizeTiers.length ? normalizeCellValue(sizeTiers[i]) : null,
        value: i < prices.length ? normalizeCellValue(prices[i]) : null,
      });
    }
    return {
      kind: 'tier_price',
      id,
      key,
      label,
      tiers,
      warnings,
      extraFields: extractExtraFields(rawValue, new Set(['size_tier', 'price'])),
    };
  }

  // Tier-based percentage: { size_tier: [...], percentage: [...] }
  if (hasSizeTier && hasPercentageArray) {
    const sizeTiers = rawValue['size_tier'] as unknown[];
    const percentages = rawValue['percentage'] as unknown[];
    const warnings: string[] = [];
    if (sizeTiers.length !== percentages.length) {
      warnings.push(
        `Aligned unequal tier lengths (size_tier: ${sizeTiers.length}, percentage: ${percentages.length}).`,
      );
    }
    const len = Math.max(sizeTiers.length, percentages.length);
    const tiers: AdditionalChargeTierRow[] = [];
    for (let i = 0; i < len; i++) {
      tiers.push({
        id: nextUid(`tier-${key}`),
        sizeTier: i < sizeTiers.length ? normalizeCellValue(sizeTiers[i]) : null,
        value: i < percentages.length ? normalizeCellValue(percentages[i]) : null,
      });
    }
    return {
      kind: 'tier_percentage',
      id,
      key,
      label,
      tiers,
      warnings,
      extraFields: extractExtraFields(rawValue, new Set(['size_tier', 'percentage'])),
    };
  }

  // Threshold-based: { over, every?, price }
  if ((hasOver || hasEvery) && hasPrice && !hasPriceArray) {
    return {
      kind: 'threshold',
      id,
      key,
      label,
      hasOver,
      hasEvery,
      over: hasOver ? normalizeCellValue(rawValue['over']) : null,
      every: hasEvery ? normalizeCellValue(rawValue['every']) : null,
      price: normalizeCellValue(rawValue['price']),
      extraFields: extractExtraFields(rawValue, new Set(['over', 'every', 'price'])),
    };
  }

  // Fixed scalar price: { price }
  if (hasPrice && !hasPriceArray && !hasSizeTier && !hasOver && !hasEvery) {
    return {
      kind: 'fixed_price',
      id,
      key,
      label,
      price: normalizeCellValue(rawValue['price']),
      extraFields: extractExtraFields(rawValue, new Set(['price'])),
    };
  }

  // Scalar percentage: { percentage }
  if (hasPercentage && !hasPercentageArray && !hasSizeTier) {
    return {
      kind: 'percentage',
      id,
      key,
      label,
      percentage: normalizeCellValue(rawValue['percentage']),
      extraFields: extractExtraFields(rawValue, new Set(['percentage'])),
    };
  }

  // Fallback for unexpected additional charge shapes
  return {
    kind: 'unsupported',
    id,
    key,
    label,
    extraFields: {},
    rawValue: structuredCloneSafe(rawValue),
    entries: Object.entries(rawValue).map(([entryKey, entryVal]) => ({
      key: formatChargeLabel(entryKey),
      displayValue:
        typeof entryVal === 'object' && entryVal !== null
          ? JSON.stringify(entryVal)
          : String(entryVal),
    })),
  };
}

export function transformAdditionalChargeSection(
  key: string,
  record: Record<string, unknown>,
  expanded: boolean,
): AdditionalChargeSection {
  const originalKeyOrder = Object.keys(record);
  const displayKeyOrder = orderKeys(originalKeyOrder, PREFERRED_CHARGE_DISPLAY_ORDER);
  const items = displayKeyOrder.map((chargeKey) =>
    transformAdditionalChargeItem(chargeKey, record[chargeKey]),
  );

  return {
    kind: 'additional_charge',
    key,
    label: formatSectionHeaderLabel(key),
    expanded,
    originalKeyOrder,
    items,
  };
}

function transformSizeBasedSection(
  key: string,
  record: Record<string, unknown>,
): SizeBasedPricingSection {
  const warnings: string[] = [];
  const rawItemTiers = Array.isArray(record['item_tier']) ? record['item_tier'] : [];
  const rawSizeTiers = Array.isArray(record['size_tier']) ? record['size_tier'] : [];

  const maxRowPrices = rawSizeTiers.reduce<number>((maxLen, row) => {
    if (isPlainRecord(row) && Array.isArray(row['price'])) {
      return Math.max(maxLen, row['price'].length);
    }
    return maxLen;
  }, 0);

  const columnCount = Math.max(rawItemTiers.length, maxRowPrices);
  const itemTierColumns: SizeColumnHeader[] = [];
  for (let i = 0; i < columnCount; i++) {
    itemTierColumns.push({
      id: nextUid(`${key}-col`),
      itemTier: i < rawItemTiers.length ? normalizeCellValue(rawItemTiers[i]) : null,
    });
  }

  const sizeRows: SizePricingRow[] = [];
  rawSizeTiers.forEach((rawRow, rowIndex) => {
    if (!isPlainRecord(rawRow)) {
      warnings.push(`Skipped invalid size_tier entry at index ${rowIndex}.`);
      return;
    }
    const rawRowPrices = Array.isArray(rawRow['price']) ? rawRow['price'] : [];
    if (rawRowPrices.length !== rawItemTiers.length) {
      warnings.push(
        `Size ${String(rawRow['size'] ?? rowIndex)} price count (${rawRowPrices.length}) differed from item_tier count (${rawItemTiers.length}); aligned automatically.`,
      );
    }
    const prices: PricingCellValue[] = [];
    for (let i = 0; i < columnCount; i++) {
      prices.push(i < rawRowPrices.length ? normalizeCellValue(rawRowPrices[i]) : null);
    }
    sizeRows.push({
      id: nextUid(`${key}-row`),
      size: 'size' in rawRow ? normalizeCellValue(rawRow['size']) : null,
      prices,
    });
  });

  const additionalCharges = isPlainRecord(record['additional_charge'])
    ? transformAdditionalChargeSection('additional_charge', record['additional_charge'], true)
    : null;

  const knownKeys = new Set(['discount', 'item_tier', 'size_tier', 'additional_charge']);
  return {
    kind: 'size_based',
    key,
    label: formatSectionHeaderLabel(key),
    expanded: INITIALLY_EXPANDED_SECTIONS.has(key),
    discount: 'discount' in record ? normalizeCellValue(record['discount']) : null,
    itemTierColumns,
    sizeRows,
    additionalCharges,
    extraFields: extractExtraFields(record, knownKeys),
    warnings,
  };
}

function transformUnsupportedSection(key: string, rawValue: unknown): UnsupportedPricingSection {
  const entries = isPlainRecord(rawValue)
    ? Object.entries(rawValue).map(([k, v]) => ({
        key: formatChargeLabel(k),
        displayValue: typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v),
      }))
    : [{ key: 'Value', displayValue: String(rawValue) }];

  return {
    kind: 'unsupported',
    key,
    label: formatSectionHeaderLabel(key),
    expanded: false,
    rawValue: structuredCloneSafe(rawValue),
    entries,
  };
}

export function transformPricingPayload(raw: unknown): TransformedPricingDocument {
  const globalWarnings: string[] = [];

  if (!isPlainRecord(raw)) {
    globalWarnings.push('Pricing JSON root must be an object.');
    return {
      envelope: {
        root: {},
        data: {},
        embroideredSpecials: {},
        ruiKeyOrder: [],
      },
      sections: [],
      globalWarnings,
    };
  }

  const rootWithoutData = extractExtraFields(raw, new Set(['data']));
  const rawData = isPlainRecord(raw['data']) ? raw['data'] : {};
  if (!isPlainRecord(raw['data'])) {
    globalWarnings.push('Missing "data" object in pricing JSON.');
  }

  const dataWithoutSpecials = extractExtraFields(rawData, new Set(['embroidered_specials']));
  const rawEmbroidered = isPlainRecord(rawData['embroidered_specials'])
    ? rawData['embroidered_specials']
    : {};
  if (!isPlainRecord(rawData['embroidered_specials'])) {
    globalWarnings.push('Missing "data.embroidered_specials" object in pricing JSON.');
  }

  const specialsWithoutRui = extractExtraFields(rawEmbroidered, new Set(['rui']));
  const rawRui = isPlainRecord(rawEmbroidered['rui']) ? rawEmbroidered['rui'] : {};
  if (!isPlainRecord(rawEmbroidered['rui'])) {
    globalWarnings.push('Missing "data.embroidered_specials.rui" object in pricing JSON.');
  }

  const ruiKeyOrder = Object.keys(rawRui);
  const displayOrder = orderKeys(ruiKeyOrder, PREFERRED_SECTION_ORDER);

  const sections: PricingSection[] = displayOrder.map((key) => {
    const value = rawRui[key];
    if (!isPlainRecord(value)) {
      return transformUnsupportedSection(key, value);
    }
    if (isAdditionalChargeContainer(key, value)) {
      return transformAdditionalChargeSection(
        key,
        value,
        INITIALLY_EXPANDED_SECTIONS.has(key),
      );
    }
    if (isSizeBasedConfig(value)) {
      return transformSizeBasedSection(key, value);
    }
    if (isFlatPricingConfig(value)) {
      return transformFlatSection(key, value);
    }
    return transformUnsupportedSection(key, value);
  });

  return {
    envelope: {
      root: rootWithoutData,
      data: dataWithoutSpecials,
      embroideredSpecials: specialsWithoutRui,
      ruiKeyOrder,
    },
    sections,
    globalWarnings,
  };
}

function serializeAdditionalChargeItem(item: AdditionalChargeItem): unknown {
  switch (item.kind) {
    case 'fixed_price':
      return {
        price: item.price,
        ...structuredCloneSafe(item.extraFields),
      };
    case 'percentage':
      return {
        percentage: item.percentage,
        ...structuredCloneSafe(item.extraFields),
      };
    case 'tier_price':
      return {
        price: item.tiers.map((t) => t.value),
        size_tier: item.tiers.map((t) => t.sizeTier),
        ...structuredCloneSafe(item.extraFields),
      };
    case 'tier_percentage':
      return {
        size_tier: item.tiers.map((t) => t.sizeTier),
        percentage: item.tiers.map((t) => t.value),
        ...structuredCloneSafe(item.extraFields),
      };
    case 'threshold': {
      const result: Record<string, unknown> = {};
      if (item.hasOver) {
        result['over'] = item.over;
      }
      if (item.hasEvery) {
        result['every'] = item.every;
      }
      result['price'] = item.price;
      return {
        ...result,
        ...structuredCloneSafe(item.extraFields),
      };
    }
    case 'unsupported':
      return structuredCloneSafe(item.rawValue);
  }
}

function serializeAdditionalChargeSection(
  section: AdditionalChargeSection,
): Record<string, unknown> {
  const byKey = new Map<string, AdditionalChargeItem>();
  for (const item of section.items) {
    byKey.set(item.key, item);
  }

  const result: Record<string, unknown> = {};
  for (const key of section.originalKeyOrder) {
    const item = byKey.get(key);
    if (item) {
      result[key] = serializeAdditionalChargeItem(item);
    }
  }
  for (const item of section.items) {
    if (!(item.key in result)) {
      result[item.key] = serializeAdditionalChargeItem(item);
    }
  }
  return result;
}

function serializeSection(section: PricingSection): unknown {
  switch (section.kind) {
    case 'flat':
      return {
        price: section.columns.map((c) => c.price),
        discount: section.discount,
        item_tier: section.columns.map((c) => c.itemTier),
        ...structuredCloneSafe(section.extraFields),
      };
    case 'size_based': {
      const serialized: Record<string, unknown> = {
        discount: section.discount,
        item_tier: section.itemTierColumns.map((c) => c.itemTier),
        size_tier: section.sizeRows.map((row) => ({
          size: row.size,
          price: [...row.prices],
        })),
      };
      if (section.additionalCharges) {
        serialized['additional_charge'] = serializeAdditionalChargeSection(
          section.additionalCharges,
        );
      }
      return {
        ...serialized,
        ...structuredCloneSafe(section.extraFields),
      };
    }
    case 'additional_charge':
      return serializeAdditionalChargeSection(section);
    case 'unsupported':
      return structuredCloneSafe(section.rawValue);
  }
}

export function exportPricingDocument(doc: TransformedPricingDocument): RawPricingPayload {
  const sectionsByKey = new Map<string, PricingSection>();
  for (const section of doc.sections) {
    sectionsByKey.set(section.key, section);
  }

  const rui: Record<string, unknown> = {};
  for (const key of doc.envelope.ruiKeyOrder) {
    const section = sectionsByKey.get(key);
    if (section) {
      rui[key] = serializeSection(section);
    }
  }
  for (const section of doc.sections) {
    if (!(section.key in rui)) {
      rui[section.key] = serializeSection(section);
    }
  }

  return {
    ...structuredCloneSafe(doc.envelope.root),
    data: {
      ...structuredCloneSafe(doc.envelope.data),
      embroidered_specials: {
        ...structuredCloneSafe(doc.envelope.embroideredSpecials),
        rui,
      },
    },
  };
}
