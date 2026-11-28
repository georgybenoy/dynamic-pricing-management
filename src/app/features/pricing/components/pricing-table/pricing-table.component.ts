import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Plus } from 'lucide';
import { FlatPricingSection, PricingCellValue } from '../../../../core/models/pricing.models';
import { LucideIconComponent } from '../../../../shared/components/lucide-icon/lucide-icon.component';
import { DiscountEditorComponent } from '../discount-editor/discount-editor.component';
import { PricingColumnComponent } from '../pricing-column/pricing-column.component';

@Component({
  selector: 'app-pricing-table',
  standalone: true,
  imports: [LucideIconComponent, PricingColumnComponent, DiscountEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div>
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <button
          type="button"
          (click)="addColumn.emit()"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] bg-[#65C2DD] hover:bg-[#52B3CF] text-white text-[12px] font-medium transition-colors cursor-pointer"
        >
          <app-lucide-icon [icon]="plusIcon" [size]="12" [strokeWidth]="2.75" />
          <span>Add Column</span>
        </button>

        <span class="text-[11px] text-[#777777]">
          {{ section().columns.length }} {{ section().columns.length === 1 ? 'tier' : 'tiers' }}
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

      @if (section().columns.length === 0) {
        <div
          class="border border-dashed border-[#E5E7EB] rounded-[2px] px-4 py-6 text-center text-[12px] text-[#777777]"
        >
          No pricing tiers configured. Click <strong>+ Add Column</strong> to add the first tier.
        </div>
      } @else {
        <div class="w-full overflow-x-auto border border-[#E5E7EB] rounded-[2px] bg-white">
          <div class="flex flex-nowrap min-w-max">
            @for (col of section().columns; track col.id; let idx = $index) {
              <app-pricing-column
                [sectionKey]="section().key"
                [sectionLabel]="section().label"
                [column]="col"
                [columnIndex]="idx"
                [canRemove]="section().columns.length > 1"
                [resetEpoch]="resetEpoch()"
                (tierChange)="tierChange.emit({ columnIndex: idx, value: $event })"
                (priceChange)="priceChange.emit({ columnIndex: idx, value: $event })"
                (removeColumn)="removeColumn.emit(idx)"
                (validityChange)="validityChange.emit($event)"
              />
            }
          </div>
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
    </div>
  `,
})
export class PricingTableComponent {
  readonly section = input.required<FlatPricingSection>();
  readonly resetEpoch = input<number>(0);

  readonly addColumn = output<void>();
  readonly removeColumn = output<number>();
  readonly tierChange = output<{ readonly columnIndex: number; readonly value: PricingCellValue }>();
  readonly priceChange = output<{
    readonly columnIndex: number;
    readonly value: PricingCellValue;
  }>();
  readonly discountChange = output<PricingCellValue>();
  readonly validityChange = output<{ readonly fieldId: string; readonly valid: boolean }>();

  protected readonly plusIcon = Plus;
}
