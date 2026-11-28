import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Minus, Plus } from 'lucide';
import { LucideIconComponent } from '../../../../shared/components/lucide-icon/lucide-icon.component';

@Component({
  selector: 'app-pricing-accordion',
  standalone: true,
  imports: [LucideIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    <section class="w-full">
      <button
        type="button"
        [attr.aria-expanded]="expanded()"
        [attr.aria-controls]="'accordion-panel-' + sectionKey()"
        (click)="toggled.emit()"
        class="w-full flex items-center justify-between px-4 py-2.5 bg-[#2F427F] hover:bg-[#27386D] text-white text-left transition-colors cursor-pointer select-none rounded-t-[2px]"
        [class.rounded-b-[2px]]="!expanded()"
      >
        <span class="flex items-center gap-2 text-[13px] font-medium tracking-wide uppercase">
          <span>{{ title() }}</span>
          @if (badge(); as badgeText) {
            <span
              class="px-1.5 py-0.5 text-[10px] font-normal tracking-normal normal-case rounded-[2px] bg-white/15 text-white/90"
            >
              {{ badgeText }}
            </span>
          }
        </span>

        <app-lucide-icon
          [icon]="expanded() ? minusIcon : plusIcon"
          [size]="14"
          [strokeWidth]="2.5"
        />
      </button>

      @if (expanded()) {
        <div
          [id]="'accordion-panel-' + sectionKey()"
          class="bg-white border border-t-0 border-[#E5E7EB] px-4 py-4 rounded-b-[2px]"
        >
          <ng-content />
        </div>
      }
    </section>
  `,
})
export class PricingAccordionComponent {
  readonly sectionKey = input.required<string>();
  readonly title = input.required<string>();
  readonly expanded = input<boolean>(false);
  readonly badge = input<string | null>(null);

  readonly toggled = output<void>();

  protected readonly plusIcon = Plus;
  protected readonly minusIcon = Minus;
}
