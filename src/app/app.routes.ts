import { Routes } from '@angular/router';
import { PricingComponent } from './features/pricing/pricing.component';

export const routes: Routes = [
  {
    path: '',
    component: PricingComponent,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
