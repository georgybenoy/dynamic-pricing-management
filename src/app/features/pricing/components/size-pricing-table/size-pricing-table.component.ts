import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Plus, X } from 'lucide';
import {
  PricingCellValue,
  SizeBasedPricingSection,
} from '../../../../core/models/pricing.models';
import { LucideIconComponent } from '../../../../shared/components/lucide-icon/lucide-icon.component';
import { PricingValueInputComponent } from '../../../../shared/components/pricing-value-input/pricing-value-input.component';
import { AdditionalChargeUpdate } from '../../services/pricing-store';
import { AdditionalChargeEditorComponent } from '../additional-charge-editor/additional-charge-editor.component';
import { DiscountEditorComponent } from '../discount-editor/discount-editor.component';

@Component({
  selector: 'app-size-pricing-table',
  standalone: true,
  imports: [
    LucideIconComponent,
    PricingValueInputComponent,
    DiscountEditorComponent,
    AdditionalChargeEditorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div>
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="addColumn.emit()"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] bg-[#65C2DD] hover:bg-[#52B3CF] text-white text-[12px] font-medium transition-colors cursor-pointer"
          >
            <app-lucide-icon [icon]="plusIcon" [size]="12" [strokeWidth]="2.75" />
            <span>Add Column</span>
          </button>

          <button
            type="button"
            (click)="addSizeRow.emit()"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[#2F427F] text-[#2F427F] hover:bg-[#2F427F]/5 text-[12px] font-medium transition-colors cursor-pointer"
          >
            <app-lucide-icon [icon]="plusIcon" [size]="12" [strokeWidth]="2.5" />
            <span>Add Size Row</span>
          </button>
        </div>

        <span class="text-[11px] text-[#777777]">
          {{ section().sizeRows.length }} sizes × {{ section().itemTierColumns.length }} tiers
        </span>
      </div>

      @if (section().warnings.length > 0) {
        <div
          class="mb-3 px-3 py-2 rounded-[3px] bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E]"
        >
          @for (warning of section().warnings; track warning) {
            <p>{{ warning }}</p>
          }
        </div>
      }

      @if (section().itemTierColumns.length === 0 && section().sizeRows.length === 0) {
        <div
          class="border border-dashed border-[#E5E7EB] rounded-[2px] px-4 py-6 text-center text-[12px] text-[#777777]"
        >
          No size pricing matrix configured. Add a column and size row to begin.
        </div>
      } @else {
        <div class="w-full overflow-x-auto border border-[#E5E7EB] rounded-[2px] bg-white">
          <table class="border-collapse min-w-full text-left">
            <thead>
              <tr class="bg-[#EFF5FA] border-b border-[#E5E7EB]">
                <th
                  scope="col"
                  class="sticky left-0 z-10 bg-[#EFF5FA] border-r border-[#E5E7EB] px-3 py-2 min-w-[124px] align-bottom"
                >
                  <span class="block text-[11px] font-semibold uppercase tracking-wide text-[#555555]">
                    Size / Qty Tier
                  </span>
                </th>

                @for (col of section().itemTierColumns; track col.id; let colIdx = $index) {
                  <th scope="col" class="px-2 pt-1.5 pb-2.5 min-w-[100px] w-[104px] align-top font-normal">
                    <div class="h-[18px] flex items-center justify-start mb-1">
                      <button
                        type="button"
                        [disabled]="section().itemTierColumns.length <= 1"
                        [attr.aria-label]="'Remove FR column ' + (colIdx + 1)"
                        [title]="
                          section().itemTierColumns.length > 1
                            ? 'Remove column'
                            : 'At least one column must remain'
                        "
                        (click)="removeColumn.emit(colIdx)"
                        class="inline-flex items-center justify-center w-4 h-4 rounded-[2px] text-[#333333] transition-colors"
                        [class.hover:text-[#DC2626]]="section().itemTierColumns.length > 1"
                        [class.hover:bg-black/5]="section().itemTierColumns.length > 1"
                        [class.cursor-pointer]="section().itemTierColumns.length > 1"
                        [class.opacity-30]="section().itemTierColumns.length <= 1"
                        [class.cursor-not-allowed]="section().itemTierColumns.length <= 1"
                      >
                        <app-lucide-icon [icon]="closeIcon" [size]="12" [strokeWidth]="2.75" />
                      </button>
                    </div>
                    <app-pricing-value-input
                      [value]="col.itemTier"
                      mode="tier"
                      placeholder="Tier"
                      [ariaLabel]="'FR column ' + (colIdx + 1) + ' item tier'"
                      [fieldId]="section().key + ':tier:' + col.id"
                      [resetEpoch]="resetEpoch()"
                      (valueChange)="tierChange.emit({ columnIndex: colIdx, value: $event })"
                      (validityChange)="validityChange.emit($event)"
                    />
                  </th>
                }
              </tr>
            </thead>

            <tbody>
              @for (row of section().sizeRows; track row.id; let rowIdx = $index) {
                <tr class="border-b border-[#E5E7EB] last:border-b-0 bg-white">
                  <th
                    scope="row"
                    class="sticky left-0 z-10 bg-white border-r border-[#E5E7EB] px-2.5 py-2 align-middle font-normal"
                  >
                    <div class="flex items-center gap-1.5">
                      <button
                        type="button"
                        [disabled]="section().sizeRows.length <= 1"
                        [attr.aria-label]="'Remove size row ' + (rowIdx + 1)"
                        [title]="
                          section().sizeRows.length > 1
                            ? 'Remove size row'
                            : 'At least one size row must remain'
                        "
                        (click)="removeSizeRow.emit(rowIdx)"
                        class="inline-flex items-center justify-center w-4 h-4 shrink-0 rounded-[2px] text-[#555555] transition-colors"
                        [class.hover:text-[#DC2626]]="section().sizeRows.length > 1"
                        [class.hover:bg-black/5]="section().sizeRows.length > 1"
                        [class.cursor-pointer]="section().sizeRows.length > 1"
                        [class.opacity-30]="section().sizeRows.length <= 1"
                        [class.cursor-not-allowed]="section().sizeRows.length <= 1"
                      >
                        <app-lucide-icon [icon]="closeIcon" [size]="12" [strokeWidth]="2.5" />
                      </button>

                      <div class="w-[74px]">
                        <app-pricing-value-input
                          [value]="row.size"
                          mode="number-nonnegative"
                          placeholder="Size"
                          [ariaLabel]="'FR size row ' + (rowIdx + 1)"
                          [fieldId]="section().key + ':size:' + row.id"
                          [resetEpoch]="resetEpoch()"
                          (valueChange)="sizeChange.emit({ rowIndex: rowIdx, value: $event })"
                          (validityChange)="validityChange.emit($event)"
                        />
                      </div>
                    </div>
                  </th>

                  @for (col of section().itemTierColumns; track col.id; let colIdx = $index) {
                    <td class="px-2 py-2 align-middle">
                      <app-pricing-value-input
                        [value]="row.prices[colIdx] ?? null"
                        mode="price-or-special"
                        placeholder="0.00"
                        [ariaLabel]="
                          'FR size ' + (row.size ?? rowIdx + 1) + ' tier ' + (col.itemTier ?? colIdx + 1) + ' price'
                        "
                        [fieldId]="section().key + ':cell:' + row.id + ':' + col.id"
                        [resetEpoch]="resetEpoch()"
                        (valueChange)="
                          priceChange.emit({ rowIndex: rowIdx, columnIndex: colIdx, value: $event })
                        "
                        (validityChange)="validityChange.emit($event)"
                      />
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <app-discount-editor
        [sectionKey]="section().key"
        [sectionLabel]="section().label"
        [discount]="section().discount"
        [resetEpoch]="resetEpoch()"
        (discountChange)="discountChange.emit($event)"
        (validityChange)="validityChange.emit($event)"
      />

      @if (section().additionalCharges; as nestedCharges) {
        <div class="mt-5 pt-4 border-t border-[#E5E7EB]">
          <h3 class="text-[12px] font-semibold uppercase tracking-wide text-[#2F427F] mb-3">
            FR Additional Charges
          </h3>
          <app-additional-charge-editor
            [section]="nestedCharges"
            [parentKey]="section().key"
            [resetEpoch]="resetEpoch()"
            (chargeChange)="chargeChange.emit($event)"
            (addTier)="addChargeTier.emit($event)"
            (removeTier)="removeChargeTier.emit($event)"
            (validityChange)="validityChange.emit($event)"
          />
        </div>
      }
    </div>
  `,
})
export class SizePricingTableComponent {
  readonly section = input.required<SizeBasedPricingSection>();
  readonly resetEpoch = input<number>(0);

  readonly addColumn = output<void>();
  readonly removeColumn = output<number>();
  readonly addSizeRow = output<void>();
  readonly removeSizeRow = output<number>();
  readonly tierChange = output<{ readonly columnIndex: number; readonly value: PricingCellValue }>();
  readonly sizeChange = output<{ readonly rowIndex: number; readonly value: PricingCellValue }>();
  readonly priceChange = output<{
    readonly rowIndex: number;
    readonly columnIndex: number;
    readonly value: PricingCellValue;
  }>();
  readonly discountChange = output<PricingCellValue>();
  readonly chargeChange = output<{
    readonly chargeKey: string;
    readonly update: AdditionalChargeUpdate;
  }>();
  readonly addChargeTier = output<string>();
  readonly removeChargeTier = output<{ readonly chargeKey: string; readonly tierIndex: number }>();
  readonly validityChange = output<{ readonly fieldId: string; readonly valid: boolean }>();

  protected readonly plusIcon = Plus;
  protected readonly closeIcon = X;
}
