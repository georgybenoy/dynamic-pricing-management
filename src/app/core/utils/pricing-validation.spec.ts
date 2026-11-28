import {
  formatPricingCellValue,
  isTransientNumericTyping,
  isValidPricingCell,
  parsePricingInput,
} from './pricing-validation';

describe('pricing-validation', () => {
  it('accepts numeric values and special tokens for price-or-special mode', () => {
    expect(parsePricingInput('4.52', 'price-or-special')).toEqual({ valid: true, value: 4.52 });
    expect(parsePricingInput('0', 'price-or-special')).toEqual({ valid: true, value: 0 });
    expect(parsePricingInput('dropout', 'price-or-special')).toEqual({
      valid: true,
      value: 'dropout',
    });
    expect(parsePricingInput('N/A', 'price-or-special')).toEqual({ valid: true, value: 'n/a' });
    expect(parsePricingInput('quote', 'percentage-or-special')).toEqual({
      valid: true,
      value: 'quote',
    });
  });

  it('rejects invalid numeric inputs, negative values, and empty input', () => {
    expect(parsePricingInput('', 'price-or-special').valid).toBe(false);
    expect(parsePricingInput('-1.5', 'price-or-special').valid).toBe(false);
    expect(parsePricingInput('12abc', 'price-or-special').valid).toBe(false);
    expect(parsePricingInput('invalid', 'price-or-special').valid).toBe(false);
    expect(parsePricingInput('150', 'discount').valid).toBe(false);
    expect(parsePricingInput('0', 'number-positive').valid).toBe(false);
  });

  it('accepts numeric and range tier values', () => {
    expect(parsePricingInput('100', 'tier')).toEqual({ valid: true, value: 100 });
    expect(parsePricingInput('5000+', 'tier')).toEqual({ valid: true, value: '5000+' });
    expect(parsePricingInput('1-5', 'tier')).toEqual({ valid: true, value: '1-5' });
  });

  it('detects transient decimal typing accurately without flagging empty strings', () => {
    expect(isTransientNumericTyping('4.')).toBe(true);
    expect(isTransientNumericTyping('16.0')).toBe(true);
    expect(isTransientNumericTyping('4.50')).toBe(true);
    expect(isTransientNumericTyping('4.52')).toBe(false);
    expect(isTransientNumericTyping('')).toBe(false);
  });

  it('formats cell values and validates stored values', () => {
    expect(formatPricingCellValue(6)).toBe('6');
    expect(formatPricingCellValue('dropout')).toBe('dropout');
    expect(formatPricingCellValue(null)).toBe('');
    expect(isValidPricingCell(null, 'price-or-special').valid).toBe(false);
    expect(isValidPricingCell('dropout', 'price-or-special').valid).toBe(true);
  });
});
