import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormValueControl, transformedValue } from '@angular/forms/signals';
import { PricingCellValue } from '../../../core/models/pricing.models';
import {
  formatPricingCellValue,
  isTransientNumericTyping,
  isValidPricingCell,
  parsePricingInput,
  PricingInputMode,
} from '../../../core/utils/pricing-validation';

@Component({
  selector: 'app-pricing-value-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full">
      <input
        type="text"
        [value]="rawValue()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-invalid]="hasError()"
        [placeholder]="placeholder()"
        [title]="errorMessage() ?? ''"
        (focus)="onFocus()"
        (input)="onInput($event)"
        (blur)="onBlur()"
        class="w-full h-[29px] px-2.5 text-[12px] leading-tight text-[#333333] bg-[#F7F7F7] border rounded-[3px] outline-none transition-colors tabular-nums placeholder:text-[#9CA3AF]"
        [class.border-[#E5E7EB]]="!hasError()"
        [class.hover:border-[#CBD5E1]]="!hasError()"
        [class.focus:border-[#65C2DD]]="!hasError()"
        [class.focus:bg-white]="!hasError()"
        [class.border-[#DC2626]]="hasError()"
        [class.bg-[#FEF2F2]]="hasError()"
        [class.focus:border-[#DC2626]]="hasError()"
      />
      @if (errorMessage(); as msg) {
        <p class="mt-0.5 text-[10px] leading-tight text-[#DC2626] truncate" [title]="msg">
          {{ msg }}
        </p>
      }
    </div>
  `,
})
export class PricingValueInputComponent implements FormValueControl<PricingCellValue> {
  readonly value = model.required<PricingCellValue>();
  readonly mode = input<PricingInputMode>('price-or-special');
  readonly ariaLabel = input<string>('Pricing value');
  readonly placeholder = input<string>('');
  readonly resetEpoch = input<number>(0);
  readonly fieldId = input<string>('');

  readonly validityChange = output<{ readonly fieldId: string; readonly valid: boolean }>();

  private readonly isEditing = signal(false);
  private lastKnownValid: PricingCellValue = null;

  protected readonly rawValue = transformedValue<PricingCellValue, string>(this.value, {
    parse: (raw: string) => {
      if (this.isEditing() && raw.trim() !== '' && isTransientNumericTyping(raw)) {
        return {};
      }
      const parsed = parsePricingInput(raw, this.mode(), this.lastKnownValid);
      if (parsed.valid && parsed.value !== undefined) {
        this.lastKnownValid = parsed.value;
        return { value: parsed.value };
      }
      return {
        error: {
          kind: 'invalidPricingInput',
          message: parsed.error ?? 'Invalid value',
        },
      };
    },
    format: (modelVal: PricingCellValue) => {
      this.lastKnownValid = modelVal;
      return formatPricingCellValue(modelVal);
    },
  });

  protected readonly errorMessage = computed<string | null>(() => {
    const parseErrs = this.rawValue.parseErrors();
    if (parseErrs.length > 0) {
      return parseErrs[0]?.message ?? 'Invalid value';
    }
    if (!this.isEditing()) {
      const check = isValidPricingCell(this.value(), this.mode());
      if (!check.valid) {
        return check.error ?? 'Invalid value';
      }
    }
    return null;
  });

  protected readonly hasError = computed<boolean>(() => this.errorMessage() !== null);

  constructor() {
    let lastEpoch = 0;
    effect(() => {
      const epoch = this.resetEpoch();
      if (epoch !== lastEpoch) {
        lastEpoch = epoch;
        const currentVal = untracked(() => this.value());
        this.isEditing.set(false);
        this.rawValue.set(formatPricingCellValue(currentVal));
      }
    });

    effect(() => {
      const id = this.fieldId();
      const valid = !this.hasError();
      if (id) {
        this.validityChange.emit({ fieldId: id, valid });
      }
    });
  }

  protected onFocus(): void {
    this.isEditing.set(true);
  }

  protected onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.rawValue.set(target.value);
  }

  protected onBlur(): void {
    this.isEditing.set(false);
    const currentRaw = this.rawValue();
    this.rawValue.set(currentRaw);
    if (this.rawValue.parseErrors().length === 0) {
      this.rawValue.set(formatPricingCellValue(this.value()));
    }
  }
}
