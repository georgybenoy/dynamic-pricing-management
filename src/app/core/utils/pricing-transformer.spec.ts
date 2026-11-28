import pricingFixture from '../../../../pricing.json';
import { RawPricingPayload } from '../models/pricing.models';
import {
  exportPricingDocument,
  formatChargeLabel,
  formatSectionHeaderLabel,
  resetTransformerIdSequence,
  transformPricingPayload,
} from './pricing-transformer';

describe('pricing-transformer', () => {
  beforeEach(() => {
    resetTransformerIdSequence();
  });

  it('transforms and round-trips the complete pricing.json with lossless fidelity', () => {
    const doc = transformPricingPayload(pricingFixture as RawPricingPayload);

    expect(doc.globalWarnings).toEqual([]);
    expect(doc.sections.map((s) => s.key)).toEqual([
      'default',
      'inserts',
      'fr',
      'additional_charge',
      'fancy',
      'hi_vis',
      'reflective',
      'fancy_inserts',
    ]);

    const defaultSection = doc.sections.find((s) => s.key === 'default');
    const insertsSection = doc.sections.find((s) => s.key === 'inserts');
    const frSection = doc.sections.find((s) => s.key === 'fr');
    const addChargeSection = doc.sections.find((s) => s.key === 'additional_charge');

    expect(defaultSection?.expanded).toBe(true);
    expect(insertsSection?.expanded).toBe(false);
    expect(frSection?.expanded).toBe(false);
    expect(addChargeSection?.expanded).toBe(true);

    if (defaultSection?.kind === 'flat') {
      expect(defaultSection.columns.length).toBe(31);
      expect(defaultSection.columns[0].itemTier).toBe(1);
      expect(defaultSection.columns[0].price).toBe(4.52);
      expect(defaultSection.columns[30].price).toBe('dropout');
    } else {
      throw new Error('Expected default section to be flat');
    }

    const reflectiveSection = doc.sections.find((s) => s.key === 'reflective');
    if (reflectiveSection?.kind === 'flat') {
      expect(reflectiveSection.columns.length).toBe(28);
      expect(reflectiveSection.columns[0].price).toBe('n/a');
      expect(reflectiveSection.columns[27].price).toBe('dropout');
    } else {
      throw new Error('Expected reflective section to be flat');
    }

    if (frSection?.kind === 'size_based') {
      expect(frSection.itemTierColumns.length).toBe(10);
      expect(frSection.sizeRows.length).toBe(9);
      expect(frSection.additionalCharges?.items.length).toBe(10);
    } else {
      throw new Error('Expected fr section to be size_based');
    }

    if (addChargeSection?.kind === 'additional_charge') {
      expect(addChargeSection.items.length).toBe(13);
      const sizeCharge = addChargeSection.items.find((i) => i.key === 'size');
      expect(sizeCharge?.kind).toBe('tier_percentage');
      if (sizeCharge?.kind === 'tier_percentage') {
        expect(sizeCharge.tiers[2].value).toBe('quote');
      }
      const stitchCharge = addChargeSection.items.find((i) => i.key === 'stitch_overcharge');
      expect(stitchCharge?.kind).toBe('threshold');
      if (stitchCharge?.kind === 'threshold') {
        expect(stitchCharge.hasEvery).toBe(true);
        expect(stitchCharge.over).toBe(10000);
        expect(stitchCharge.every).toBe(1000);
      }
      const colorCharge = addChargeSection.items.find(
        (i) => i.key === 'no_of_color_overcharge',
      );
      expect(colorCharge?.kind).toBe('threshold');
      if (colorCharge?.kind === 'threshold') {
        expect(colorCharge.hasEvery).toBe(false);
        expect(colorCharge.over).toBe(6);
      }
    } else {
      throw new Error('Expected additional_charge section');
    }

    const exported = exportPricingDocument(doc);
    expect(exported).toEqual(pricingFixture);
  });

  it('handles empty arrays, missing properties, null values, and unequal array lengths', () => {
    const edgePayload: RawPricingPayload = {
      data: {
        embroidered_specials: {
          rui: {
            empty_flat: {
              item_tier: [],
              price: [],
              discount: null,
            },
            mismatched_flat: {
              item_tier: [1, 5, 10],
              price: [2.5],
            },
            fr_mismatched: {
              discount: 5,
              item_tier: [1, 10],
              size_tier: [{ size: 2.0, price: [9.0] }],
            },
            additional_charge: {
              weird_charge: { custom_rule: true, note: 'manual' },
              uneven_tiers: { size_tier: [10, 20], price: [1.5] },
            },
          },
        },
      },
    };

    const doc = transformPricingPayload(edgePayload);
    const emptyFlat = doc.sections.find((s) => s.key === 'empty_flat');
    expect(emptyFlat?.kind).toBe('flat');
    if (emptyFlat?.kind === 'flat') {
      expect(emptyFlat.columns).toEqual([]);
      expect(emptyFlat.discount).toBeNull();
    }

    const mismatched = doc.sections.find((s) => s.key === 'mismatched_flat');
    if (mismatched?.kind === 'flat') {
      expect(mismatched.columns.length).toBe(3);
      expect(mismatched.columns[1].price).toBeNull();
      expect(mismatched.warnings.length).toBeGreaterThan(0);
    }

    const frMismatched = doc.sections.find((s) => s.key === 'fr_mismatched');
    if (frMismatched?.kind === 'size_based') {
      expect(frMismatched.sizeRows[0].prices).toEqual([9.0, null]);
      expect(frMismatched.warnings.length).toBeGreaterThan(0);
    }

    const addCharge = doc.sections.find((s) => s.key === 'additional_charge');
    if (addCharge?.kind === 'additional_charge') {
      const weird = addCharge.items.find((i) => i.key === 'weird_charge');
      expect(weird?.kind).toBe('unsupported');
      const uneven = addCharge.items.find((i) => i.key === 'uneven_tiers');
      expect(uneven?.kind).toBe('tier_price');
      if (uneven?.kind === 'tier_price') {
        expect(uneven.tiers.length).toBe(2);
        expect(uneven.tiers[1].value).toBeNull();
      }
    }

    const exported = exportPricingDocument(doc);
    expect(exported.data?.embroidered_specials?.rui?.['weird_charge']).toBeUndefined();
    expect(
      (exported.data?.embroidered_specials?.rui?.['additional_charge'] as Record<string, unknown>)[
        'weird_charge'
      ],
    ).toEqual({ custom_rule: true, note: 'manual' });
  });

  it('formats dynamic section and charge labels cleanly', () => {
    expect(formatSectionHeaderLabel('additional_charge')).toBe('ADDITIONAL CHARGE');
    expect(formatSectionHeaderLabel('fancy_inserts')).toBe('FANCY INSERTS');
    expect(formatChargeLabel('blunt_corners')).toBe('Blunt Corners');
    expect(formatChargeLabel('no_of_color_overcharge')).toBe('No Of Color Overcharge');
  });

  it('handles invalid non-object JSON safely without crashing', () => {
    const doc = transformPricingPayload(null);
    expect(doc.sections).toEqual([]);
    expect(doc.globalWarnings.length).toBeGreaterThan(0);
  });
});
