import {
  PricingCellValue,
  SPECIAL_PRICING_TOKENS,
  SpecialPricingToken,
} from '../models/pricing.models';

export type PricingInputMode =
  | 'price-or-special'
  | 'percentage-or-special'
  | 'tier'
  | 'discount'
  | 'number-positive'
  | 'number-nonnegative';

export interface ParsedPricingInput {
  readonly valid: boolean;
  readonly value?: PricingCellValue;
  readonly error?: string;
}

const STRICT_NUMBER_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const RANGE_TIER_REGEX = /^\d+(?:\s*-\s*\d+|\+)$/;

export function isSpecialPricingToken(value: unknown): value is SpecialPricingToken {
  if (typeof value !== 'string') {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return (SPECIAL_PRICING_TOKENS as readonly string[]).includes(normalized);
}

export function formatPricingCellValue(value: PricingCellValue): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value);
}

export function isTransientNumericTyping(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed === '.') {
    return true;
  }
  return /^\d+\.$/.test(trimmed) || /^\d+\.\d*0$/.test(trimmed);
}

export function parsePricingInput(
  raw: string,
  mode: PricingInputMode,
  preservedOriginal?: PricingCellValue,
): ParsedPricingInput {
  const trimmed = raw.trim();

  if (trimmed === '') {
    return {
      valid: false,
      error: 'Value is required',
    };
  }

  const lower = trimmed.toLowerCase();

  // Preserve exact pre-existing special/custom JSON string if user hasn't altered its text
  if (
    typeof preservedOriginal === 'string' &&
    trimmed === preservedOriginal.trim() &&
    !STRICT_NUMBER_REGEX.test(trimmed)
  ) {
    return { valid: true, value: preservedOriginal };
  }

  if (mode === 'price-or-special' || mode === 'percentage-or-special') {
    if (isSpecialPricingToken(lower)) {
      return { valid: true, value: lower };
    }
    if (STRICT_NUMBER_REGEX.test(trimmed)) {
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num < 0) {
        return { valid: false, error: 'Must be a number >= 0' };
      }
      return { valid: true, value: num };
    }
    const hint =
      mode === 'percentage-or-special'
        ? 'Enter a number >= 0 or "quote" / "n/a"'
        : 'Enter a number >= 0 or "dropout" / "n/a" / "quote"';
    return { valid: false, error: hint };
  }

  if (mode === 'tier') {
    if (isSpecialPricingToken(lower) || RANGE_TIER_REGEX.test(trimmed)) {
      return { valid: true, value: isSpecialPricingToken(lower) ? lower : trimmed };
    }
    if (STRICT_NUMBER_REGEX.test(trimmed)) {
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num < 0) {
        return { valid: false, error: 'Tier must be >= 0' };
      }
      return { valid: true, value: num };
    }
    return { valid: false, error: 'Enter a valid tier (e.g. 100 or 100+)' };
  }

  // Strictly numeric modes: discount, number-positive, number-nonnegative
  if (!STRICT_NUMBER_REGEX.test(trimmed)) {
    return { valid: false, error: 'Enter a valid number' };
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { valid: false, error: 'Enter a finite number' };
  }

  if (mode === 'discount') {
    if (num < 0 || num > 100) {
      return { valid: false, error: 'Discount must be between 0 and 100' };
    }
    return { valid: true, value: num };
  }

  if (mode === 'number-positive') {
    if (num <= 0) {
      return { valid: false, error: 'Must be greater than 0' };
    }
    return { valid: true, value: num };
  }

  if (num < 0) {
    return { valid: false, error: 'Must be >= 0' };
  }
  return { valid: true, value: num };
}

export function isValidPricingCell(
  value: PricingCellValue,
  mode: PricingInputMode,
): { valid: boolean; error?: string } {
  if (value === null || value === undefined || value === '') {
    return { valid: false, error: 'Value is required' };
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { valid: false, error: 'Must be a finite number' };
    }
    if (mode === 'discount' && (value < 0 || value > 100)) {
      return { valid: false, error: 'Discount must be between 0 and 100' };
    }
    if (mode === 'number-positive' && value <= 0) {
      return { valid: false, error: 'Must be greater than 0' };
    }
    if (value < 0) {
      return { valid: false, error: 'Must be >= 0' };
    }
    return { valid: true };
  }
  return parsePricingInput(String(value), mode, value);
}
