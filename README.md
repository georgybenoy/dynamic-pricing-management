# Dynamic Pricing Management System

A production-quality Angular application for managing nested embroidered-specials pricing rules (`data.embroidered_specials.rui` from `pricing.json`) with reactive Signal-based state, dynamic column/row manipulation, validation, reset, and lossless JSON export.

## Tech Stack

- **Angular 22** (standalone components, modern `@if` / `@for` / `@switch` control flow, `OnPush` change detection)
- **TypeScript** (`strict: true`, `strictTemplates: true`)
- **State Management**: Angular Signals (`signal`, `computed`, `effect`) via `PricingStore` with immutable updates
- **Signal Forms**: `@angular/forms/signals` (`FormValueControl`, `transformedValue`) with custom parsing/formatting and transient decimal typing protection
- **Styling**: Tailwind CSS
- **Icons**: Lucide (`lucide`)
- **Testing**: Vitest (`ng test`)

## Supported Pricing Structures

All configurations inside `data.embroidered_specials.rui` in `pricing.json` are dynamically transformed and editable:

1. **Flat Tier Pricing** (`default`, `inserts`, `fancy`, `hi_vis`, `reflective`, `fancy_inserts`)
   - Dynamic column counts (e.g., 31 tiers in `default`, 28 tiers in `reflective`, 30 tiers in `fancy_inserts`)
   - Preserves special string tokens (`dropout`, `n/a`) alongside numeric prices
   - Add new item-tier columns (`+ Add Column`), remove any column (`×`), and edit tiers, prices, and `Discount *`
2. **Size-Based Matrix Pricing** (`fr`)
   - 2D grid of `size_tier` rows × `item_tier` columns with intersection prices
   - Add/remove both item-tier columns and size rows while maintaining array alignment
   - Includes `Discount *` and FR's nested `additional_charge` configuration (`FR Additional Charges`)
3. **Additional Charges** (`additional_charge` and `fr.additional_charge`)
   - Dynamically detects schema per charge key:
     - **Fixed price**: e.g., `blunt_corners`, `square_corners`, `metallic_merrow`
     - **Percentage**: e.g., `irregular_shape`
     - **Threshold-based**: e.g., `stitch_overcharge` (`over`, `every`, `price`), `no_of_color_overcharge` (`over`, `price`)
     - **Tier-based price / percentage**: e.g., `velcro_one_side`, `velcro_two_side`, `pressure_sensitive`, `size` (including special string tokens such as `quote`) with add/remove tier row support
     - **Unsupported fallback**: preserves unknown structures without crashing
4. **Edge Cases & Export Integrity**
   - Handles empty arrays, missing properties, null values, unequal `item_tier`/`price` lengths, invalid numeric input, and preserves the original nested JSON envelope and key ordering on export.

## Project Structure

```text
src/app/
├── core/
│   ├── models/pricing.models.ts
│   ├── services/pricing-data.service.ts
│   └── utils/
│       ├── pricing-transformer.ts
│       └── pricing-validation.ts
├── features/pricing/
│   ├── components/
│   │   ├── pricing-accordion/
│   │   ├── pricing-table/
│   │   ├── pricing-column/
│   │   ├── size-pricing-table/
│   │   ├── additional-charge-editor/
│   │   └── discount-editor/
│   ├── services/pricing-store.ts
│   └── pricing.component.ts
└── shared/
    ├── components/
    │   ├── lucide-icon/
    │   └── pricing-value-input/
    └── pipes/format-label.pipe.ts
```

## Setup & Execution

```bash
# Install dependencies
npm install

# Start development server (http://localhost:4200/)
npm start
# or
npx ng serve

# Run unit and component tests
npm test -- --watch=false
# or
npx ng test --watch=false

# Run strict TypeScript check
npx tsc --noEmit

# Build for production
npm run build
# or
npx ng build
```

> **Note for directories containing `#`**: `angular.json` disables Vite prebundling/HMR (`prebundle: false`, `liveReload: false`, `hmr: false`) and `vitest.config.mts` inlines `rxjs` so the dev server and test runner work cleanly even when the project directory path contains `#`. In standard paths without `#`, `liveReload` and `hmr` can be re-enabled if desired.
