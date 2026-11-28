import { TestBed } from '@angular/core/testing';
import pricingFixture from '../../../../../pricing.json';
import { RawPricingPayload } from '../../../core/models/pricing.models';
import { PricingStore } from './pricing-store';

describe('PricingStore', () => {
  let store: PricingStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(PricingStore);
    store.loadFromRaw(pricingFixture as RawPricingPayload);
  });

  it('initializes sections, computed stats, and clean dirty state', () => {
    expect(store.hasData()).toBe(true);
    expect(store.isDirty()).toBe(false);
    expect(store.summaryStats().totalSections).toBe(8);
    expect(store.summaryStats().flatTables).toBe(6);
    expect(store.summaryStats().sizeRows).toBe(9);
  });

  it('updates item tier, price, and discount immutably', () => {
    const beforeDefault = store.sections().find((s) => s.key === 'default');
    store.updateItemTier('default', 0, 2);
    store.updatePrice('default', 0, 5.25);
    store.updateDiscount('default', 10);

    const afterDefault = store.sections().find((s) => s.key === 'default');
    expect(afterDefault).not.toBe(beforeDefault);
    expect(store.isDirty()).toBe(true);

    if (afterDefault?.kind === 'flat') {
      expect(afterDefault.columns[0].itemTier).toBe(2);
      expect(afterDefault.columns[0].price).toBe(5.25);
      expect(afterDefault.discount).toBe(10);
    }

    const exported = store.exportedPayload();
    const exportedDefault = exported?.data?.embroidered_specials?.rui?.['default'] as {
      item_tier: unknown[];
      price: unknown[];
      discount: number;
    };
    expect(exportedDefault.item_tier[0]).toBe(2);
    expect(exportedDefault.price[0]).toBe(5.25);
    expect(exportedDefault.discount).toBe(10);
  });

  it('preserves special string values such as dropout, n/a, and quote', () => {
    store.updatePrice('default', 2, 'n/a');
    store.updatePrice('reflective', 1, 'dropout');
    store.updateAdditionalCharge('additional_charge', 'size', {
      kind: 'tier_row',
      tierIndex: 0,
      field: 'value',
      value: 'quote',
    });

    const exported = store.exportedPayload();
    const def = exported?.data?.embroidered_specials?.rui?.['default'] as { price: unknown[] };
    const ref = exported?.data?.embroidered_specials?.rui?.['reflective'] as { price: unknown[] };
    const sizeCharge = (
      exported?.data?.embroidered_specials?.rui?.['additional_charge'] as Record<
        string,
        { percentage: unknown[] }
      >
    )['size'];

    expect(def.price[2]).toBe('n/a');
    expect(ref.price[1]).toBe('dropout');
    expect(sizeCharge.percentage[0]).toBe('quote');
  });

  it('adds and removes first, middle, and last columns cleanly with aligned arrays', () => {
    store.addPricingColumn('default', 6000, 0.55);
    let def = store.sections().find((s) => s.key === 'default');
    if (def?.kind !== 'flat') {
      throw new Error('Expected flat');
    }
    expect(def.columns.length).toBe(32);
    expect(def.columns[31].itemTier).toBe(6000);
    expect(def.columns[31].price).toBe(0.55);

    // Remove first column (tier 1)
    store.removePricingColumn('default', 0);
    // Remove middle column (index 10)
    const middleNextTier = store.sections().find((s) => s.key === 'default');
    const expectedTierAfterMiddle =
      middleNextTier?.kind === 'flat' ? middleNextTier.columns[11].itemTier : null;
    store.removePricingColumn('default', 10);
    // Remove last column (6000)
    def = store.sections().find((s) => s.key === 'default');
    if (def?.kind !== 'flat') {
      throw new Error('Expected flat');
    }
    store.removePricingColumn('default', def.columns.length - 1);

    def = store.sections().find((s) => s.key === 'default');
    if (def?.kind !== 'flat') {
      throw new Error('Expected flat');
    }
    expect(def.columns.length).toBe(29);
    expect(def.columns[0].itemTier).toBe(5);
    expect(def.columns[10].itemTier).toBe(expectedTierAfterMiddle);
    expect(def.columns[def.columns.length - 1].price).toBe('dropout');
  });

  it('adds and removes columns and size rows in FR size-based matrix while keeping alignment', () => {
    store.addPricingColumn('fr', 5000, 2.5);
    store.addSizeRow('fr', 6.5, 4.0);

    const fr = store.sections().find((s) => s.key === 'fr');
    if (fr?.kind !== 'size_based') {
      throw new Error('Expected fr size_based');
    }
    expect(fr.itemTierColumns.length).toBe(11);
    expect(fr.sizeRows.length).toBe(10);
    expect(fr.sizeRows.every((row) => row.prices.length === 11)).toBe(true);
    expect(fr.sizeRows[0].prices[10]).toBe(2.5);
    expect(fr.sizeRows[9].size).toBe(6.5);
    expect(fr.sizeRows[9].prices[0]).toBe(4.0);

    store.updateSizeTier('fr', 0, 2.25);
    store.updatePrice('fr', 1, 9.99, 0);
    store.removePricingColumn('fr', 0);
    store.removeSizeRow('fr', 9);

    const updatedFr = store.sections().find((s) => s.key === 'fr');
    if (updatedFr?.kind !== 'size_based') {
      throw new Error('Expected fr size_based');
    }
    expect(updatedFr.itemTierColumns.length).toBe(10);
    expect(updatedFr.sizeRows.length).toBe(9);
    expect(updatedFr.sizeRows[0].size).toBe(2.25);
    expect(updatedFr.sizeRows[0].prices[0]).toBe(9.99);
    expect(updatedFr.sizeRows.every((row) => row.prices.length === 10)).toBe(true);
  });

  it('updates top-level and FR nested additional charges and resets to original JSON', () => {
    store.updateAdditionalCharge('additional_charge', 'blunt_corners', {
      kind: 'fixed_price',
      price: 0.25,
    });
    store.updateAdditionalCharge('additional_charge', 'stitch_overcharge', {
      kind: 'threshold',
      field: 'every',
      value: 2000,
    });
    store.addAdditionalChargeTier('additional_charge', 'velcro_one_side');
    store.updateAdditionalCharge('fr', 'irregular_shape', {
      kind: 'percentage',
      percentage: 35,
    });

    const exportedBeforeReset = store.exportedPayload();
    const velcro = (
      exportedBeforeReset?.data?.embroidered_specials?.rui?.['additional_charge'] as Record<
        string,
        { size_tier: unknown[]; price: unknown[] }
      >
    )['velcro_one_side'];
    expect(velcro.size_tier.length).toBe(3);

    store.resetPricing();
    expect(store.isDirty()).toBe(false);
    expect(store.exportedPayload()).toEqual(pricingFixture);
  });
});
