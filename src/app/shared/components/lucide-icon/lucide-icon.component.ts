import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { createElement, IconNode } from 'lucide';

@Component({
  selector: 'app-lucide-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span #host class="inline-flex items-center justify-center shrink-0" aria-hidden="true"></span>`,
})
export class LucideIconComponent {
  readonly icon = input.required<IconNode>();
  readonly size = input<number>(14);
  readonly strokeWidth = input<number>(2);
  readonly svgClass = input<string>('');

  private readonly host = viewChild.required<ElementRef<HTMLSpanElement>>('host');

  constructor() {
    effect(() => {
      const container = this.host().nativeElement;
      const iconNode = this.icon();
      const size = this.size();
      const strokeWidth = this.strokeWidth();
      const extraClass = this.svgClass();

      const svg = createElement(iconNode, {
        width: size,
        height: size,
        'stroke-width': strokeWidth,
        class: extraClass ? `lucide ${extraClass}` : 'lucide',
      });
      container.replaceChildren(svg);
    });
  }
}
