import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { environment } from '../environements/environment.dev';
import { routes } from './app.routes';
import { httpInterceptor } from './helper/http-interceptor';
import {httpErrorInterceptor} from './helper/http-error-interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideAnimationsAsync(),
    provideHttpClient(withInterceptors([httpInterceptor, httpErrorInterceptor])),
    providePrimeNG({
      theme: { preset: Aura },
      ripple: true,
      license: environment.primeNgLicenseKey,
    }),
  ],
};