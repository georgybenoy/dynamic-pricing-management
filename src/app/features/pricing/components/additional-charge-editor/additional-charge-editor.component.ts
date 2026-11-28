import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Plus, X } from 'lucide';
import {
  AdditionalChargeSection,
  PricingCellValue,
} from '../../../../core/models/pricing.models';
import { LucideIconComponent } from '../../../../shared/components/lucide-icon/lucide-icon.component';
import { PricingValueInputComponent } from '../../../../shared/components/pricing-value-input/pricing-value-input.component';
import { AdditionalChargeUpdate } from '../../services/pricing-store';

@Component({
  selector: 'app-additional-charge-editor',
  standalone: true,
  imports: [LucideIconComponent, PricingValueInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="divide-y divide-[#EFEFEF]">
      @for (item of section().items; track item.id) {
        <div class="py-3.5 first:pt-0 last:pb-0">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#F2F2F2]">
            <h4 class="text-[13px] font-semibold text-[#333333]">
              {{ item.label }}
            </h4>

            @if (item.kind === 'tier_price' || item.kind === 'tier_percentage') {
              <button
                type="button"
                (click)="addTier.emit(item.key)"
                class="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] bg-[#65C2DD] hover:bg-[#52B3CF] text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                <app-lucide-icon [icon]="plusIcon" [size]="11" [strokeWidth]="2.75" />
                <span>Add Tier</span>
              </button>
            }
          </div>

          @switch (item.kind) {
            @case ('fixed_price') {
              <div class="w-full max-w-[260px]">
                <label class="block text-[12px] font-medium text-[#333333] mb-1.5">
                  Price <span class="text-[#DC2626]">*</span>
                </label>
                <app-pricing-value-input
                  [value]="item.price"
                  mode="price-or-special"
                  placeholder="0.00"
                  [ariaLabel]="item.label + ' Price'"
                  [fieldId]="scopePrefix() + ':' + item.key + ':price'"
                  [resetEpoch]="resetEpoch()"
                  (valueChange)="emitFixedPrice(item.key, $event)"
                  (validityChange)="validityChange.emit($event)"
                />
              </div>
            }

            @case ('percentage') {
              <div class="w-full max-w-[260px]">
                <label class="block text-[12px] font-medium text-[#333333] mb-1.5">
                  Percentage <span class="text-[#DC2626]">*</span>
                </label>
                <app-pricing-value-input
                  [value]="item.percentage"
                  mode="percentage-or-special"
                  placeholder="0"
                  [ariaLabel]="item.label + ' Percentage'"
                  [fieldId]="scopePrefix() + ':' + item.key + ':percentage'"
                  [resetEpoch]="resetEpoch()"
                  (valueChange)="emitPercentage(item.key, $event)"
                  (validityChange)="validityChange.emit($event)"
                />
              </div>
            }

            @case ('threshold') {
              <div class="flex flex-wrap gap-4">
                @if (item.hasOver) {
                  <div class="w-full max-w-[160px]">
                    <label class="block text-[12px] font-medium text-[#333333] mb-1.5">
                      Over <span class="text-[#DC2626]">*</span>
                    </label>
                    <app-pricing-value-input
                      [value]="item.over"
                      mode="number-nonnegative"
                      placeholder="0"
                      [ariaLabel]="item.label + ' Over'"
                      [fieldId]="scopePrefix() + ':' + item.key + ':over'"
                      [resetEpoch]="resetEpoch()"
                      (valueChange)="emitThreshold(item.key, 'over', $event)"
                      (validityChange)="validityChange.emit($event)"
                    />
                  </div>
                }

                @if (item.hasEvery) {
                  <div class="w-full max-w-[160px]">
                    <label class="block text-[12px] font-medium text-[#333333] mb-1.5">
                      Every <span class="text-[#DC2626]">*</span>
                    </label>
                    <app-pricing-value-input
                      [value]="item.every"
                      mode="number-positive"
                      placeholder="1"
                      [ariaLabel]="item.label + ' Every'"
                      [fieldId]="scopePrefix() + ':' + item.key + ':every'"
                      [resetEpoch]="resetEpoch()"
                      (valueChange)="emitThreshold(item.key, 'every', $event)"
                      (validityChange)="validityChange.emit($event)"
                    />
                  </div>
                }

                <div class="w-full max-w-[160px]">
                  <label class="block text-[12px] font-medium text-[#333333] mb-1.5">
                    Price <span class="text-[#DC2626]">*</span>
                  </label>
                  <app-pricing-value-input
                    [value]="item.price"
                    mode="price-or-special"
                    placeholder="0.00"
                    [ariaLabel]="item.label + ' Price'"
                    [fieldId]="scopePrefix() + ':' + item.key + ':price'"
                    [resetEpoch]="resetEpoch()"
                    (valueChange)="emitThreshold(item.key, 'price', $event)"
                    (validityChange)="validityChange.emit($event)"
                  />
                </div>
              </div>
            }

            @case ('tier_price') {
              @if (item.warnings.length > 0) {
                <p class="mb-2 text-[11px] text-[#92400E]">{{ item.warnings.join(' ') }}</p>
              }
              <div class="w-full max-w-[460px] overflow-x-auto border border-[#E5E7EB] rounded-[2px]">
                <table class="w-full border-collapse text-left">
                  <thead>
                    <tr class="bg-[#EFF5FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#555555]">
                      <th class="px-2.5 py-1.5">Size Tier</th>
                      <th class="px-2.5 py-1.5">Price</th>
                      <th class="px-2 py-1.5 w-9 text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (tier of item.tiers; track tier.id; let tierIdx = $index) {
                      <tr class="border-b border-[#E5E7EB] last:border-b-0 bg-white">
                        <td class="px-2.5 py-2">
                          <app-pricing-value-input
                            [value]="tier.sizeTier"
                            mode="number-nonnegative"
                            placeholder="Size"
                            [ariaLabel]="item.label + ' tier ' + (tierIdx + 1) + ' size'"
                            [fieldId]="scopePrefix() + ':' + item.key + ':size:' + tier.id"
                            [resetEpoch]="resetEpoch()"
                            (valueChange)="emitTierRow(item.key, tierIdx, 'sizeTier', $event)"
                            (validityChange)="validityChange.emit($event)"
                          />
                        </td>
                        <td class="px-2.5 py-2">
                          <app-pricing-value-input
                            [value]="tier.value"
                            mode="price-or-special"
                            placeholder="0.00"
                            [ariaLabel]="item.label + ' tier ' + (tierIdx + 1) + ' price'"
                            [fieldId]="scopePrefix() + ':' + item.key + ':val:' + tier.id"
                            [resetEpoch]="resetEpoch()"
                            (valueChange)="emitTierRow(item.key, tierIdx, 'value', $event)"
                            (validityChange)="validityChange.emit($event)"
                          />
                        </td>
                        <td class="px-2 py-2 text-center">
                          <button
                            type="button"
                            [disabled]="item.tiers.length <= 1"
                            [attr.aria-label]="'Remove ' + item.label + ' tier ' + (tierIdx + 1)"
                            (click)="removeTier.emit({ chargeKey: item.key, tierIndex: tierIdx })"
                            class="inline-flex items-center justify-center w-5 h-5 rounded-[2px] text-[#555555] transition-colors"
                            [class.hover:text-[#DC2626]]="item.tiers.length > 1"
                            [class.cursor-pointer]="item.tiers.length > 1"
                            [class.opacity-30]="item.tiers.length <= 1"
                            [class.cursor-not-allowed]="item.tiers.length <= 1"
                          >
                            <app-lucide-icon [icon]="closeIcon" [size]="12" [strokeWidth]="2.5" />
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            @case ('tier_percentage') {
              @if (item.warnings.length > 0) {
                <p class="mb-2 text-[11px] text-[#92400E]">{{ item.warnings.join(' ') }}</p>
              }
              <div class="w-full max-w-[460px] overflow-x-auto border border-[#E5E7EB] rounded-[2px]">
                <table class="w-full border-collapse text-left">
                  <thead>
                    <tr class="bg-[#EFF5FA] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#555555]">
                      <th class="px-2.5 py-1.5">Size Tier</th>
                      <th class="px-2.5 py-1.5">Percentage / Token</th>
                      <th class="px-2 py-1.5 w-9 text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (tier of item.tiers; track tier.id; let tierIdx = $index) {
                      <tr class="border-b border-[#E5E7EB] last:border-b-0 bg-white">
                        <td class="px-2.5 py-2">
                          <app-pricing-value-input
                            [value]="tier.sizeTier"
                            mode="number-nonnegative"
                            placeholder="Size"
                            [ariaLabel]="item.label + ' tier ' + (tierIdx + 1) + ' size'"
                            [fieldId]="scopePrefix() + ':' + item.key + ':size:' + tier.id"
                            [resetEpoch]="resetEpoch()"
                            (valueChange)="emitTierRow(item.key, tierIdx, 'sizeTier', $event)"
                            (validityChange)="validityChange.emit($event)"
                          />
                        </td>
                        <td class="px-2.5 py-2">
                          <app-pricing-value-input
                            [value]="tier.value"
                            mode="percentage-or-special"
                            placeholder="0 or quote"
                            [ariaLabel]="item.label + ' tier ' + (tierIdx + 1) + ' percentage'"
                            [fieldId]="scopePrefix() + ':' + item.key + ':val:' + tier.id"
                            [resetEpoch]="resetEpoch()"
                            (valueChange)="emitTierRow(item.key, tierIdx, 'value', $event)"
                            (validityChange)="validityChange.emit($event)"
                          />
                        </td>
                        <td class="px-2 py-2 text-center">
                          <button
                            type="button"
                            [disabled]="item.tiers.length <= 1"
                            [attr.aria-label]="'Remove ' + item.label + ' tier ' + (tierIdx + 1)"
                            (click)="removeTier.emit({ chargeKey: item.key, tierIndex: tierIdx })"
                            class="inline-flex items-center justify-center w-5 h-5 rounded-[2px] text-[#555555] transition-colors"
                            [class.hover:text-[#DC2626]]="item.tiers.length > 1"
                            [class.cursor-pointer]="item.tiers.length > 1"
                            [class.opacity-30]="item.tiers.length <= 1"
                            [class.cursor-not-allowed]="item.tiers.length <= 1"
                          >
                            <app-lucide-icon [icon]="closeIcon" [size]="12" [strokeWidth]="2.5" />
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            @case ('unsupported') {
              <div class="rounded-[3px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-[12px]">
                <p class="text-[11px] text-[#777777] mb-2">
                  Unrecognized additional charge structure (preserved on export):
                </p>
                <dl class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  @for (entry of item.entries; track entry.key) {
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
        </div>
      }
    </div>
  `,
})
export class AdditionalChargeEditorComponent {
  readonly section = input.required<AdditionalChargeSection>();
  readonly parentKey = input<string>('root');
  readonly resetEpoch = input<number>(0);

  readonly chargeChange = output<{
    readonly chargeKey: string;
    readonly update: AdditionalChargeUpdate;
  }>();
  readonly addTier = output<string>();
  readonly removeTier = output<{ readonly chargeKey: string; readonly tierIndex: number }>();
  readonly validityChange = output<{ readonly fieldId: string; readonly valid: boolean }>();

  protected readonly plusIcon = Plus;
  protected readonly closeIcon = X;

  protected scopePrefix(): string {
    return `${this.parentKey()}:${this.section().key}`;
  }

  protected emitFixedPrice(chargeKey: string, price: PricingCellValue): void {
    this.chargeChange.emit({
      chargeKey,
      update: { kind: 'fixed_price', price },
    });
  }

  protected emitPercentage(chargeKey: string, percentage: PricingCellValue): void {
    this.chargeChange.emit({
      chargeKey,
      update: { kind: 'percentage', percentage },
    });
  }

  protected emitThreshold(
    chargeKey: string,
    field: 'over' | 'every' | 'price',
    value: PricingCellValue,
  ): void {
    this.chargeChange.emit({
      chargeKey,
      update: { kind: 'threshold', field, value },
    });
  }

  protected emitTierRow(
    chargeKey: string,
    tierIndex: number,
    field: 'sizeTier' | 'value',
    value: PricingCellValue,
  ): void {
    this.chargeChange.emit({
      chargeKey,
      update: { kind: 'tier_row', tierIndex, field, value },
    });
  }
}
