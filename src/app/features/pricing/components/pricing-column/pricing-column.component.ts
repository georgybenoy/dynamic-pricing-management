import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { X } from 'lucide';
import { FlatPricingColumn, PricingCellValue } from '../../../../core/models/pricing.models';
import { LucideIconComponent } from '../../../../shared/components/lucide-icon/lucide-icon.component';
import { PricingValueInputComponent } from '../../../../shared/components/pricing-value-input/pricing-value-input.component';

@Component({
  selector: 'app-pricing-column',
  standalone: true,
  imports: [LucideIconComponent, PricingValueInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-[104px] shrink-0 flex flex-col">
      <!-- Tier Header Band -->
      <div class="bg-[#EFF5FA] border-b border-[#E5E7EB] px-2 pt-1.5 pb-2.5 flex flex-col">
        <div class="h-[18px] flex items-center justify-start mb-1">
          <button
            type="button"
            [disabled]="!canRemove()"
            [attr.aria-label]="'Remove column ' + (columnIndex() + 1)"
            [title]="canRemove() ? 'Remove column' : 'At least one column must remain'"
            (click)="removeColumn.emit()"
            class="inline-flex items-center justify-center w-4 h-4 rounded-[2px] text-[#333333] transition-colors"
            [class.hover:text-[#DC2626]]="canRemove()"
            [class.hover:bg-black/5]="canRemove()"
            [class.cursor-pointer]="canRemove()"
            [class.opacity-30]="!canRemove()"
            [class.cursor-not-allowed]="!canRemove()"
          >
            <app-lucide-icon [icon]="closeIcon" [size]="12" [strokeWidth]="2.75" />
          </button>
        </div>

        <app-pricing-value-input
          [value]="column().itemTier"
          mode="tier"
          placeholder="Tier"
          [ariaLabel]="sectionLabel() + ' column ' + (columnIndex() + 1) + ' item tier'"
          [fieldId]="sectionKey() + ':tier:' + column().id"
          [resetEpoch]="resetEpoch()"
          (valueChange)="tierChange.emit($event)"
          (validityChange)="validityChange.emit($event)"
        />
      </div>

      <!-- Price Row Band -->
      <div class="bg-white px-2 py-2.5 flex flex-col">
        <span class="text-[12px] font-semibold text-[#333333] mb-1.5 leading-none">
          Price
        </span>
        <app-pricing-value-input
          [value]="column().price"
          mode="price-or-special"
          placeholder="0.00"
          [ariaLabel]="sectionLabel() + ' column ' + (columnIndex() + 1) + ' price'"
          [fieldId]="sectionKey() + ':price:' + column().id"
          [resetEpoch]="resetEpoch()"
          (valueChange)="priceChange.emit($event)"
          (validityChange)="validityChange.emit($event)"
        />
      </div>
    </div>
  `,
})
export class PricingColumnComponent {
  readonly sectionKey = input.required<string>();
  readonly sectionLabel = input.required<string>();
  readonly column = input.required<FlatPricingColumn>();
  readonly columnIndex = input.required<number>();
  readonly canRemove = input<boolean>(true);
  readonly resetEpoch = input<number>(0);

  readonly tierChange = output<PricingCellValue>();
  readonly priceChange = output<PricingCellValue>();
  readonly removeColumn = output<void>();
  readonly validityChange = output<{ readonly fieldId: string; readonly valid: boolean }>();

  protected readonly closeIcon = X;
}
