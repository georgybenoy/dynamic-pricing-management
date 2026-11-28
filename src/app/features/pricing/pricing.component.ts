import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import {
  AlertTriangle,
  ChevronsDownUp,
  ChevronsUpDown,
  Code2,
  Copy,
  Download,
  RotateCcw,
  X,
} from 'lucide';
import { LucideIconComponent } from '../../shared/components/lucide-icon/lucide-icon.component';
import { AdditionalChargeEditorComponent } from './components/additional-charge-editor/additional-charge-editor.component';
import { PricingAccordionComponent } from './components/pricing-accordion/pricing-accordion.component';
import { PricingTableComponent } from './components/pricing-table/pricing-table.component';
import { SizePricingTableComponent } from './components/size-pricing-table/size-pricing-table.component';
import { PricingStore } from './services/pricing-store';

@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [
    LucideIconComponent,
    PricingAccordionComponent,
    PricingTableComponent,
    SizePricingTableComponent,
    AdditionalChargeEditorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-white text-[#333333]">
      <!-- Compact Header Bar -->
      <header class="border-b border-[#E5E7EB] bg-white sticky top-0 z-20">
        <div
          class="max-w-[1280px] mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div class="flex flex-wrap items-center gap-2.5 min-w-0">
            <h1 class="text-[14px] font-semibold text-[#2F427F] tracking-tight">
              Pricing Management
            </h1>
            <span class="text-[11px] text-[#777777] hidden sm:inline">
              Embroidered Specials · RUI
            </span>

            @if (store.isDirty()) {
              <span
                class="inline-flex items-center px-2 py-0.5 rounded-[2px] bg-[#FEF3C7] text-[#92400E] text-[11px] font-medium"
              >
                Modified
              </span>
            }

            @if (store.invalidFieldCount() > 0) {
              <span
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-medium"
              >
                <app-lucide-icon [icon]="alertIcon" [size]="11" />
                <span>{{ store.invalidFieldCount() }} invalid</span>
              </span>
            }
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              (click)="toggleAllSections()"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border border-[#E5E7EB] bg-white hover:bg-[#F7F7F7] text-[#555555] text-[12px] font-medium transition-colors cursor-pointer"
              [title]="allExpanded() ? 'Collapse all sections' : 'Expand all sections'"
            >
              <app-lucide-icon
                [icon]="allExpanded() ? collapseAllIcon : expandAllIcon"
                [size]="13"
              />
              <span class="hidden sm:inline">
                {{ allExpanded() ? 'Collapse All' : 'Expand All' }}
              </span>
            </button>

            <button
              type="button"
              (click)="showJsonPreview.set(!showJsonPreview())"
              [disabled]="!store.hasData()"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border border-[#E5E7EB] bg-white hover:bg-[#F7F7F7] text-[#555555] text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <app-lucide-icon [icon]="codeIcon" [size]="13" />
              <span>{{ showJsonPreview() ? 'Hide JSON' : 'Preview JSON' }}</span>
            </button>

            <button
              type="button"
              (click)="onReset()"
              [disabled]="!store.isDirty() && store.invalidFieldCount() === 0"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border border-[#E5E7EB] bg-white hover:bg-[#F7F7F7] text-[#333333] text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <app-lucide-icon [icon]="resetIcon" [size]="13" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              (click)="onExport()"
              [disabled]="!store.hasData() || store.invalidFieldCount() > 0"
              [title]="
                store.invalidFieldCount() > 0
                  ? 'Fix invalid inputs before exporting JSON'
                  : 'Download updated pricing JSON'
              "
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#2F427F] hover:bg-[#243466] text-white text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <app-lucide-icon [icon]="downloadIcon" [size]="13" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Main Content -->
      <main class="max-w-[1280px] mx-auto px-3 sm:px-6 py-4">
        @if (noticeMessage(); as notice) {
          <div
            role="status"
            class="mb-3 px-3 py-2 rounded-[3px] border border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1] text-[12px] flex items-center justify-between gap-2"
          >
            <span>{{ notice }}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              (click)="dismissNotice()"
              class="p-0.5 hover:bg-black/5 rounded-[2px] cursor-pointer"
            >
              <app-lucide-icon [icon]="closeIcon" [size]="13" />
            </button>
          </div>
        }

        @if (store.sectionWarnings().length > 0) {
          <div
            class="mb-3 px-3 py-2 rounded-[3px] border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] text-[12px]"
          >
            <p class="font-medium mb-0.5">Data normalization notices:</p>
            <ul class="list-disc list-inside text-[11px] space-y-0.5">
              @for (warn of store.sectionWarnings(); track warn) {
                <li>{{ warn }}</li>
              }
            </ul>
          </div>
        }

        @if (showJsonPreview() && previewJsonText()) {
          <section class="mb-4 border border-[#E5E7EB] rounded-[2px] bg-[#F9FAFB]">
            <div
              class="px-3 py-2 border-b border-[#E5E7EB] flex items-center justify-between gap-2 bg-[#F0F5FA]"
            >
              <span class="text-[12px] font-semibold text-[#2F427F]">
                Live Export JSON Preview
              </span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="onCopyJson()"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-[#E5E7EB] bg-white hover:bg-[#F7F7F7] text-[11px] font-medium text-[#333333] cursor-pointer"
                >
                  <app-lucide-icon [icon]="copyIcon" [size]="12" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  aria-label="Close JSON preview"
                  (click)="showJsonPreview.set(false)"
                  class="p-1 rounded-[2px] text-[#555555] hover:bg-black/5 cursor-pointer"
                >
                  <app-lucide-icon [icon]="closeIcon" [size]="13" />
                </button>
              </div>
            </div>
            <pre
              class="p-3 text-[11px] leading-relaxed text-[#333333] overflow-auto max-h-[340px] font-mono"
            >{{ previewJsonText() }}</pre>
          </section>
        }

        @if (store.loading()) {
          <div class="py-12 text-center text-[13px] text-[#777777]">
            Loading pricing configurations...
          </div>
        } @else if (store.loadError(); as error) {
          <div
            class="border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] rounded-[3px] px-4 py-4 text-[13px]"
          >
            <p class="font-semibold mb-1">Failed to load pricing data</p>
            <p class="text-[12px] mb-3">{{ error }}</p>
            <button
              type="button"
              (click)="store.initialize()"
              class="px-3 py-1.5 rounded-[3px] bg-[#2F427F] text-white text-[12px] font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        } @else {
          <div class="flex flex-col gap-4">
            @for (section of store.sections(); track section.key) {
              <app-pricing-accordion
                [sectionKey]="section.key"
                [title]="section.label"
                [expanded]="section.expanded"
                (toggled)="store.toggleSection(section.key)"
              >
                @switch (section.kind) {
                  @case ('flat') {
                    <app-pricing-table
                      [section]="section"
                      [resetEpoch]="store.resetEpoch()"
                      (addColumn)="store.addPricingColumn(section.key)"
                      (removeColumn)="store.removePricingColumn(section.key, $event)"
                      (tierChange)="
                        store.updateItemTier(section.key, $event.columnIndex, $event.value)
                      "
                      (priceChange)="
                        store.updatePrice(section.key, $event.columnIndex, $event.value)
                      "
                      (discountChange)="store.updateDiscount(section.key, $event)"
                      (validityChange)="store.setFieldValidity($event.fieldId, $event.valid)"
                    />
                  }

                  @case ('size_based') {
                    <app-size-pricing-table
                      [section]="section"
                      [resetEpoch]="store.resetEpoch()"
                      (addColumn)="store.addPricingColumn(section.key)"
                      (removeColumn)="store.removePricingColumn(section.key, $event)"
                      (addSizeRow)="store.addSizeRow(section.key)"
                      (removeSizeRow)="store.removeSizeRow(section.key, $event)"
                      (tierChange)="
                        store.updateItemTier(section.key, $event.columnIndex, $event.value)
                      "
                      (sizeChange)="store.updateSizeTier(section.key, $event.rowIndex, $event.value)"
                      (priceChange)="
                        store.updatePrice(
                          section.key,
                          $event.columnIndex,
                          $event.value,
                          $event.rowIndex
                        )
                      "
                      (discountChange)="store.updateDiscount(section.key, $event)"
                      (chargeChange)="
                        store.updateAdditionalCharge(section.key, $event.chargeKey, $event.update)
                      "
                      (addChargeTier)="store.addAdditionalChargeTier(section.key, $event)"
                      (removeChargeTier)="
                        store.removeAdditionalChargeTier(
                          section.key,
                          $event.chargeKey,
                          $event.tierIndex
                        )
                      "
                      (validityChange)="store.setFieldValidity($event.fieldId, $event.valid)"
                    />
                  }

                  @case ('additional_charge') {
                    <app-additional-charge-editor
                      [section]="section"
                      [parentKey]="'rui'"
                      [resetEpoch]="store.resetEpoch()"
                      (chargeChange)="
                        store.updateAdditionalCharge(section.key, $event.chargeKey, $event.update)
                      "
                      (addTier)="store.addAdditionalChargeTier(section.key, $event)"
                      (removeTier)="
                        store.removeAdditionalChargeTier(
                          section.key,
                          $event.chargeKey,
                          $event.tierIndex
                        )
                      "
                      (validityChange)="store.setFieldValidity($event.fieldId, $event.valid)"
                    />
                  }

                  @case ('unsupported') {
                    <div class="rounded-[3px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-[12px]">
                      <p class="text-[11px] text-[#777777] mb-2">
                        Unsupported pricing structure (preserved intact on JSON export):
                      </p>
                      <dl class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        @for (entry of section.entries; track entry.key) {
                          <div>
                            <dt class="text-[11px] font-medium text-[#555555]">{{ entry.key }}</dt>
                            <dd class="text-[12px] text-[#333333] font-mono break-all">
                              {{ entry.displayValue }}
                            </dd>
                          </div>
                        }
                      </dl>
                    </div>
                  }
                }
              </app-pricing-accordion>
            }
          </div>
        }
      </main>
    </div>
  `,
})
export class PricingComponent implements OnInit {
  protected readonly store = inject(PricingStore);

  protected readonly showJsonPreview = signal(false);
  private readonly localNotice = signal<string | null>(null);

  protected readonly alertIcon = AlertTriangle;
  protected readonly resetIcon = RotateCcw;
  protected readonly downloadIcon = Download;
  protected readonly codeIcon = Code2;
  protected readonly copyIcon = Copy;
  protected readonly closeIcon = X;
  protected readonly expandAllIcon = ChevronsUpDown;
  protected readonly collapseAllIcon = ChevronsDownUp;

  protected readonly allExpanded = computed(() => {
    const sections = this.store.sections();
    return sections.length > 0 && sections.every((s) => s.expanded);
  });

  protected readonly previewJsonText = computed(() =>
    this.showJsonPreview() ? this.store.exportPricingJson(true) : null,
  );

  protected readonly noticeMessage = computed(
    () => this.localNotice() ?? this.store.lastActionNotice(),
  );

  ngOnInit(): void {
    this.store.initialize();
  }

  protected toggleAllSections(): void {
    this.store.setAllExpanded(!this.allExpanded());
  }

  protected onReset(): void {
    this.localNotice.set(null);
    this.store.resetPricing();
  }

  protected dismissNotice(): void {
    this.localNotice.set(null);
    this.store.clearNotice();
  }

  protected onExport(): void {
    if (this.store.invalidFieldCount() > 0) {
      this.localNotice.set('Please fix invalid input values before exporting.');
      return;
    }
    const json = this.store.exportPricingJson(true);
    if (!json) {
      return;
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pricing-updated.json';
    link.click();
    URL.revokeObjectURL(url);

    this.localNotice.set('Exported updated pricing JSON (pricing-updated.json).');
  }

  protected async onCopyJson(): Promise<void> {
    const json = this.store.exportPricingJson(true);
    if (!json || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(json);
      this.localNotice.set('Copied exported JSON to clipboard.');
    } catch {
      this.localNotice.set('Unable to copy to clipboard; use Export JSON to download.');
    }
  }
}
