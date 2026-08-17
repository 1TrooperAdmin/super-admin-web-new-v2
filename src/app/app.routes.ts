import { Routes } from '@angular/router';
import { authGuard } from './guard/auth-guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./shell/shell').then((m) => m.Shell),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./components/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./components/products/products').then((m) => m.Products),
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./components/customers/customers').then((m) => m.Customers),
      },
      {
        path: 'customers/:id',
        loadComponent: () =>
          import('./components/customers/create-customer/create-customer').then(
            (m) => m.CreateCustomer
          ),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./components/users/user').then((m) => m.User),
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./components/reports/reports').then((m) => m.Reports),
      },
      {
        path: 'datasource',
        loadComponent: () =>
          import('./components/datasource/datasource').then((m) => m.Datasource),
      },
      {
        path: 'datasource/create',
        loadComponent: () =>
          import('./components/datasource/add-datasource/add-datasource').then(
            (m) => m.AddDatasource
          ),
      },
      {
        path: 'settings/email',
        loadComponent: () =>
          import('./components/settings/email/email').then((m) => m.Email),
      }
    ],
  },
  {
    path: 'sign-in',
    loadComponent: () =>
      import('./modules/authentication/sign-in/sign-in').then((m) => m.SignIn),
  },
  { path: '**', redirectTo: 'sign-in' },
];