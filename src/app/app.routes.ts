
import { Routes } from '@angular/router';
import { authGuard } from './guard/auth-guard';

const authFlowShellRoute = (path: string, componentPath: () => Promise<any>, data?: any) => ({
  path,
  loadComponent: () => import('./shell/shell').then((m) => m.Shell),
  children: [
    {
      path: '',
      loadComponent: componentPath,
      data,
    },
  ],
});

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
        path: 'realm',
        loadComponent: () =>
          import('./components/realm/realm').then((m) => m.Realm),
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
  authFlowShellRoute(
    'set-password',
    () => import('./modules/authentication/password-token-form/password-token-form').then((m) => m.PasswordTokenForm),
    { endpoint: 'user/set-password', title: 'Set your password', successRedirect: '/sign-in' }
  ),
  authFlowShellRoute(
    'reset-password',
    () => import('./modules/authentication/password-token-form/password-token-form').then((m) => m.PasswordTokenForm),
    { endpoint: 'user/reset-password', title: 'Reset your password', successRedirect: '/sign-in' }
  ),
authFlowShellRoute(
  'change-password',
  () => import('./modules/authentication/password-token-form/password-token-form').then((m) => m.PasswordTokenForm),
  { endpoint: 'user/change-password', title: 'Change your password', successRedirect: '/sign-in', requireOldPassword: true }
),
authFlowShellRoute(
  'forgot-password',
  () => import('./modules/authentication/password-token-form/password-token-form').then((m) => m.PasswordTokenForm),
  { endpoint: 'user/forgot-password', title: 'Reset your password', successRedirect: '/sign-in' }
),
  {
    path: 'sign-in',
    loadComponent: () =>
      import('./modules/authentication/sign-in/sign-in').then((m) => m.SignIn),
  },
  { path: '**', redirectTo: 'sign-in' },
];