import { Injectable } from '@angular/core';
import pricingJson from '../../../../pricing.json';
import { RawPricingPayload } from '../models/pricing.models';

@Injectable({
  providedIn: 'root',
})
export class PricingDataService {
  getPricingData(): RawPricingPayload {
    const raw = pricingJson as RawPricingPayload;
    if (typeof structuredClone === 'function') {
      return structuredClone(raw);
    }
    return JSON.parse(JSON.stringify(raw)) as RawPricingPayload;
  }
}
