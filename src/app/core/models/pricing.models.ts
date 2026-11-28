export type PricingCellValue = number | string | null;

export const SPECIAL_PRICING_TOKENS = ['dropout', 'n/a', 'quote'] as const;
export type SpecialPricingToken = (typeof SPECIAL_PRICING_TOKENS)[number];

export type PricingSectionKind =
  | 'flat'
  | 'size_based'
  | 'additional_charge'
  | 'unsupported';

export type AdditionalChargeKind =
  | 'fixed_price'
  | 'percentage'
  | 'tier_price'
  | 'tier_percentage'
  | 'threshold'
  | 'unsupported';

export interface FlatPricingColumn {
  readonly id: string;
  readonly itemTier: PricingCellValue;
  readonly price: PricingCellValue;
}

export interface FlatPricingSection {
  readonly kind: 'flat';
  readonly key: string;
  readonly label: string;
  readonly expanded: boolean;
  readonly discount: PricingCellValue;
  readonly columns: readonly FlatPricingColumn[];
  readonly extraFields: Readonly<Record<string, unknown>>;
  readonly warnings: readonly string[];
}

export interface SizeColumnHeader {
  readonly id: string;
  readonly itemTier: PricingCellValue;
}

export interface SizePricingRow {
  readonly id: string;
  readonly size: PricingCellValue;
  readonly prices: readonly PricingCellValue[];
}

export interface AdditionalChargeTierRow {
  readonly id: string;
  readonly sizeTier: PricingCellValue;
  readonly value: PricingCellValue;
}

export interface AdditionalChargeBase {
  readonly id: string;
  readonly key: string;
  readonly label: string;
  readonly extraFields: Readonly<Record<string, unknown>>;
}

export interface FixedPriceCharge extends AdditionalChargeBase {
  readonly kind: 'fixed_price';
  readonly price: PricingCellValue;
}

export interface PercentageCharge extends AdditionalChargeBase {
  readonly kind: 'percentage';
  readonly percentage: PricingCellValue;
}

export interface TierPriceCharge extends AdditionalChargeBase {
  readonly kind: 'tier_price';
  readonly tiers: readonly AdditionalChargeTierRow[];
  readonly warnings: readonly string[];
}

export interface TierPercentageCharge extends AdditionalChargeBase {
  readonly kind: 'tier_percentage';
  readonly tiers: readonly AdditionalChargeTierRow[];
  readonly warnings: readonly string[];
}

export interface ThresholdCharge extends AdditionalChargeBase {
  readonly kind: 'threshold';
  readonly hasOver: boolean;
  readonly hasEvery: boolean;
  readonly over: PricingCellValue;
  readonly every: PricingCellValue;
  readonly price: PricingCellValue;
}

export interface UnsupportedCharge extends AdditionalChargeBase {
  readonly kind: 'unsupported';
  readonly rawValue: unknown;
  readonly entries: readonly { readonly key: string; readonly displayValue: string }[];
}

export type AdditionalChargeItem =
  | FixedPriceCharge
  | PercentageCharge
  | TierPriceCharge
  | TierPercentageCharge
  | ThresholdCharge
  | UnsupportedCharge;

export interface AdditionalChargeSection {
  readonly kind: 'additional_charge';
  readonly key: string;
  readonly label: string;
  readonly expanded: boolean;
  readonly originalKeyOrder: readonly string[];
  readonly items: readonly AdditionalChargeItem[];
}

export interface SizeBasedPricingSection {
  readonly kind: 'size_based';
  readonly key: string;
  readonly label: string;
  readonly expanded: boolean;
  readonly discount: PricingCellValue;
  readonly itemTierColumns: readonly SizeColumnHeader[];
  readonly sizeRows: readonly SizePricingRow[];
  readonly additionalCharges: AdditionalChargeSection | null;
  readonly extraFields: Readonly<Record<string, unknown>>;
  readonly warnings: readonly string[];
}

export interface UnsupportedPricingSection {
  readonly kind: 'unsupported';
  readonly key: string;
  readonly label: string;
  readonly expanded: boolean;
  readonly rawValue: unknown;
  readonly entries: readonly { readonly key: string; readonly displayValue: string }[];
}

export type PricingSection =
  | FlatPricingSection
  | SizeBasedPricingSection
  | AdditionalChargeSection
  | UnsupportedPricingSection;

export interface RawPricingEnvelope {
  readonly root: Readonly<Record<string, unknown>>;
  readonly data: Readonly<Record<string, unknown>>;
  readonly embroideredSpecials: Readonly<Record<string, unknown>>;
  readonly ruiKeyOrder: readonly string[];
}

export interface TransformedPricingDocument {
  readonly envelope: RawPricingEnvelope;
  readonly sections: readonly PricingSection[];
  readonly globalWarnings: readonly string[];
}

export interface RawPricingPayload {
  data?: {
    embroidered_specials?: {
      rui?: Record<string, unknown>;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}
