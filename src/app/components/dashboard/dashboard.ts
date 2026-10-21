import { Component, OnInit, inject, signal } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { CustomerService } from '../customers/customers.service';
import { CommonService } from '../../shared/services/common.service';

interface DashboardItem {
  desc: string;
  icon: string;
  key: string;
  count: number;
  routerPath: string[];
}

@Component({
  selector: 'app-dashboard',
  imports: [AppCommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  private customerService = inject(CustomerService);
  private commonService = inject(CommonService);

  readonly colorList = ['#3ecd5e', '#e44002', '#952aff', '#cd3e94', '#5c6bc0'] as const;

  dashboardData = signal<DashboardItem[]>([
    {
      desc: 'Customers',
      icon: 'pi pi-users',
      key: 'customers',
      count: 0,
      routerPath: ['/customers'],
    },
    { desc: 'Users', icon: 'pi pi-user', key: 'users', count: 0, routerPath: ['/users'] },
    { desc: 'Products', icon: 'pi pi-tag', key: 'products', count: 0, routerPath: ['/products'] },
    { desc: 'Realms', icon: 'pi pi-arrows-alt', key: 'realms', count: 0, routerPath: ['/realm'] },
    { desc: 'Roles', icon: 'pi pi-shield', key: 'accessRoles', count: 0, routerPath: ['/roles'] },
  ]);

  ngOnInit() {
    this.getCustomerCount();
  }

  getCustomerCount() {
    this.customerService.getCount().subscribe({
      next: (resData) => {
        if (resData.status) {
          const { totalCustomers, totalUsers, totalProducts, totalRealms, totalAccessRoles } = resData.data.customer;
          this.dashboardData.update((items) =>
            items.map((item) => {
              switch (item.key) {
                case 'customers':
                  return { ...item, count: totalCustomers || 0 };
                case 'users':
                  return { ...item, count: totalUsers || 0 };
                case 'products':
                  return { ...item, count: totalProducts || 0 };
                case 'realms':
                  return { ...item, count: totalRealms || 0 };
                case 'accessRoles':
                  return {...item, count: totalAccessRoles || 0}
                default:
                  return item;
              }
            }),
          );
        } else {
          this.commonService.showError('Dashboard', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Dashboard',
          err.error?.message ?? 'Something went wrong, Please try again!',
        );
      },
    });
  }
}
