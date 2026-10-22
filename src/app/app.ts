import { Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AppCommonModule } from './shared/common.module';
import { MessageService } from 'primeng/api';
import { StorageService } from './shared/services/storage.service';
import { HttpLoader } from './shared/components/http-loader/http-loader';
import { WebService } from './shared/services/web.service';
import { CommonService } from './shared/services/common.service';

const PROTECTED_CUSTOMER_ROUTES = ['/customers/create', '/customers/update', '/customers/view'];
const PUBLIC_ROUTES = [
  '/sign-in',
  '/set-password',
  '/reset-password',
  '/change-password',
  '/forgot-password',
  '/password-expired',
];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ...AppCommonModule, HttpLoader],
  providers: [MessageService, WebService, CommonService],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly storageService = inject(StorageService);
  private readonly router = inject(Router);

  title = 'SOD Super Admin';
  isLoggedIn = signal(this.storageService.isLoggedIn());

  private readonly navigationEnd = toSignal(
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)),
  );

  constructor() {
    effect(() => {
      const event = this.navigationEnd();
      if (!event) return;

      if (
        !PROTECTED_CUSTOMER_ROUTES.includes(event.url) &&
        localStorage.getItem('CustomerDetails')
      ) {
        localStorage.removeItem('CustomerDetails');
        localStorage.removeItem('CustomerID');
      }
    });

    const loggedIn = !!this.storageService.getUser() && this.isLoggedIn();
    const currentPath = window.location.pathname;
    const isPublicRoute = PUBLIC_ROUTES.some((path) => currentPath.startsWith(path));

    if (!loggedIn && !isPublicRoute) {
      this.router.navigate(['/sign-in']);
    }
  }
}
