import { TestBed } from '@angular/core/testing';
import pricingFixture from '../../../../pricing.json';
import { RawPricingPayload } from '../../core/models/pricing.models';
import { PricingDataService } from '../../core/services/pricing-data.service';
import { PricingComponent } from './pricing.component';
import { PricingStore } from './services/pricing-store';

describe('PricingComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PricingComponent],
      providers: [
        {
          provide: PricingDataService,
          useValue: {
            getPricingData: () => structuredClone(pricingFixture) as RawPricingPayload,
          },
        },
      ],
    }).compileComponents();
  });

  it('renders reference sections with initial expanded/collapsed states', async () => {
    const fixture = TestBed.createComponent(PricingComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const buttons = Array.from(el.querySelectorAll('button[aria-expanded]'));
    const stateByTitle = new Map(
      buttons.map((btn) => [btn.textContent?.trim(), btn.getAttribute('aria-expanded')]),
    );

    expect(stateByTitle.get('DEFAULT')).toBe('true');
    expect(stateByTitle.get('INSERTS')).toBe('false');
    expect(stateByTitle.get('FR')).toBe('false');
    expect(stateByTitle.get('ADDITIONAL CHARGE')).toBe('true');
    expect(stateByTitle.get('FANCY')).toBe('false');
    expect(stateByTitle.get('HI VIS')).toBe('false');
    expect(stateByTitle.get('REFLECTIVE')).toBe('false');
    expect(stateByTitle.get('FANCY INSERTS')).toBe('false');
  });

  it('toggles accordions and adds/removes columns dynamically from the UI', async () => {
    const fixture = TestBed.createComponent(PricingComponent);
    const store = TestBed.inject(PricingStore);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const frToggle = Array.from(el.querySelectorAll('button[aria-expanded]')).find((b) =>
      b.textContent?.includes('FR'),
    ) as HTMLButtonElement;
    frToggle.click();
    fixture.detectChanges();

    expect(frToggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.textContent).toContain('FR Additional Charges');

    const defaultAddBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Add Column'),
    ) as HTMLButtonElement;
    defaultAddBtn.click();
    fixture.detectChanges();

    const defaultSection = store.sections().find((s) => s.key === 'default');
    expect(defaultSection?.kind === 'flat' ? defaultSection.columns.length : 0).toBe(32);

    const removeCol1Btn = el.querySelector(
      'button[aria-label="Remove column 1"]',
    ) as HTMLButtonElement;
    removeCol1Btn.click();
    fixture.detectChanges();

    const updatedDefault = store.sections().find((s) => s.key === 'default');
    expect(updatedDefault?.kind === 'flat' ? updatedDefault.columns.length : 0).toBe(31);
  });
});
