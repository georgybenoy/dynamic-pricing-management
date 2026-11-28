import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PricingCellValue } from '../../../../core/models/pricing.models';
import { PricingValueInputComponent } from '../../../../shared/components/pricing-value-input/pricing-value-input.component';

@Component({
  selector: 'app-discount-editor',
  standalone: true,
  imports: [PricingValueInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mt-3.5">
      <label class="block text-[12px] font-medium text-[#333333] mb-1.5">
        Discount <span class="text-[#DC2626]">*</span>
      </label>
      <div class="w-full max-w-[188px]">
        <app-pricing-value-input
          [value]="discount()"
          mode="discount"
          placeholder="0"
          [ariaLabel]="sectionLabel() + ' Discount'"
          [fieldId]="sectionKey() + ':discount'"
          [resetEpoch]="resetEpoch()"
          (valueChange)="discountChange.emit($event)"
          (validityChange)="validityChange.emit($event)"
        />
      </div>
    </div>
  `,
})
export class DiscountEditorComponent {
  readonly sectionKey = input.required<string>();
  readonly sectionLabel = input.required<string>();
  readonly discount = input.required<PricingCellValue>();
  readonly resetEpoch = input<number>(0);

  readonly discountChange = output<PricingCellValue>();
  readonly validityChange = output<{ readonly fieldId: string; readonly valid: boolean }>();
}
