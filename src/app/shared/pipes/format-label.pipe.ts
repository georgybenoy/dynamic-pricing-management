import { Pipe, PipeTransform } from '@angular/core';
import { formatChargeLabel } from '../../core/utils/pricing-transformer';

@Pipe({
  name: 'formatLabel',
  standalone: true,
  pure: true,
})
export class FormatLabelPipe implements PipeTransform {
  transform(value: string): string {
    return formatChargeLabel(value);
  }
}
