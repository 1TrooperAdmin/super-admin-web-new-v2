import {
  Component,
  OnInit,
  inject,
  output,
  computed,
  signal,
  ElementRef,
  HostListener,
} from '@angular/core';
import { MenuItem } from 'primeng/api';
import { AppCommonModule } from '../../shared/common.module';
import { StorageService } from '../../shared/services/storage.service';
import { AuthenticationService } from '../../modules/authentication/authentication.service';
import { CommonService } from '../../shared/services/common.service';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';

import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

@Component({
  selector: 'app-header',
  imports: [AppCommonModule],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header implements OnInit {
  private storageService = inject(StorageService);
  private authService = inject(AuthenticationService);
  private commonService = inject(CommonService);
  private loader = inject(HttpLoaderService);
  private elementRef = inject(ElementRef);

  shrinkSideNav = output<boolean>();

  menuItems: MenuItem[] = [];

  accountMenuOpen = signal(false);

  shrinkSideBar = false;
  userName = `Hi ${this.storageService.getUser()?.firstName ?? 'User'}`;

  private readonly router = inject(Router);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
  );

  private readonly authFlowRoutes = [
    '/set-password',
    '/reset-password',
    '/change-password',
    '/forgot-password',
    '/password-expired',
  ];

  private readonly isAuthFlowRoute = computed(() =>
    this.authFlowRoutes.some((p) => this.currentUrl()?.startsWith(p)),
  );

  showAccountMenu = computed(() => !this.isAuthFlowRoute());
  showNav = computed(() => !this.isAuthFlowRoute());

  ngOnInit() {
    this.menuItems = [
      { label: 'Dashboard', icon: 'pi pi-microsoft', routerLink: '/dashboard' },
      { label: 'Customers', icon: 'pi pi-users', routerLink: '/customers' },
      { label: 'Users', icon: 'pi pi-users', routerLink: '/users' },
      { label: 'Products', icon: 'pi pi-tag', routerLink: '/products' },
      { label: 'Reports', icon: 'pi pi-chart-bar', routerLink: '/reports' },
      {
        label: 'Settings',
        icon: 'pi pi-wrench',
        items: [
          { label: 'Email', routerLink: '/settings/email' }
        ]
      },
      {
        label: 'Roles',
        icon: 'pi pi-id-card',
        routerLink: '/roles'
      }
    ];
  }

  toggleAccountMenu(event: Event) {
    event.stopPropagation();
    this.accountMenuOpen.update((open) => !open);
  }

  closeAccountMenu() {
    this.accountMenuOpen.set(false);
  }

  onLogoutClick() {
    this.closeAccountMenu();
    this.logout();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.accountMenuOpen() && !this.elementRef.nativeElement.contains(event.target)) {
      this.closeAccountMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    this.closeAccountMenu();
  }

  toggleMenu() {
    this.shrinkSideBar = !this.shrinkSideBar;
    this.shrinkSideNav.emit(this.shrinkSideBar);
  }

  logout() {
    this.loader.show();
    this.authService.logout().subscribe({
      next: (resdata: { status: boolean; message: string }) => {
        if (resdata.status) {
          this.commonService.showSuccess('Authentication', resdata.message);
          this.storageService.clean();
          window.location.reload();
        } else {
          this.commonService.showSuccess('Authentication', resdata.message);
        }
      },
      error: (err: any) => {
        this.commonService.showError('Authentication', err.error?.message ?? 'Error while login!');
      },
      complete: () => {
        this.loader.hide();
      },
    });
  }
}
