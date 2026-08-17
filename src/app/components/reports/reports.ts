import { Component, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { CommonService } from '../../shared/services/common.service';
import { ConfirmationService } from 'primeng/api';
import { Subscription } from 'rxjs';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';
import { StorageService } from '../../shared/services/storage.service';
import { ReportGen } from './report-gen/report-gen';
import { CustomerService } from '../customers/customers.service';
import { ProductService } from '../products/products.service';
import { UserService } from '../users/user.service';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [AppCommonModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class Reports implements OnDestroy {
  public dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private loader = inject(HttpLoaderService);
  private customerService = inject(CustomerService);
  private productService = inject(ProductService);
  private userService = inject(UserService);

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];

  reportDetails: any = [
    {
      heading: 'Customers with User and their Realm Report',
      desc: 'Generate report of Trooper customers with list of Users and their Realms.',
      key: 'customer-user',
    },
    {
      heading: 'Customers with products Report',
      desc: 'Generate report of Trooper customers & their products in detail.',
      key: 'customer-product',
    },
    {
      heading: 'Products Report',
      desc: 'Generate reports of products provided by Trooper.',
      key: 'product',
    },
  ];

  showDialog(dialogFor: string, data: any = {}) {
    this.ref = this.dialogService.open(ReportGen, {
      header: `${dialogFor}`,
      width: '50vw',
      modal: true,
      closable: true,
      maximizable: false,
      data,
    });

    this.ref?.onClose.subscribe((data: any) => {
      if (data) {
        this.genReport(data);
      }
    });
  }

  genReport(data: any) {
    let reqData: any = {
      ...data,
      products: JSON.stringify(data.products),
    };

    if (data.key === 'customer-user') {
      reqData.users = JSON.stringify(data.users);
      this.customerReport(reqData);
    } else if (data.key === 'customer-product') {
      this.customerReport(reqData);
    } else {
      this.loader.show();
      const genReportApi = this.productService.generateReport(reqData).subscribe({
        next: (response) => {
          const blob = new Blob([response], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          });
          this.download(blob, reqData);
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Report',
            err.error.message || 'Something went wrong, Please try again!',
          );
        },
        complete: () => {
          this.loader.hide();
        },
      });

      this.subscriptions.push(genReportApi);
    }
  }

  customerReport(reqData: any) {
    this.loader.show();
    const genReportApi = this.userService.generateReport(reqData).subscribe({
      next: (response) => {
        const blob = new Blob([response], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        this.download(blob, reqData);
      },
      error: (err) => {
        this.loader.hide();
        this.commonService.showError(
          'Report',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
      complete: () => {
        this.loader.hide();
      },
    });

    this.subscriptions.push(genReportApi);
  }

  download(blob: Blob, reqData: any) {
    const downloadLink = document.createElement('a');
    const url = window.URL.createObjectURL(blob);

    if (reqData.report_type === 'XLSX') {
      downloadLink.setAttribute('download', `${reqData.key}_report.xlsx`);
    } else {
      downloadLink.setAttribute('download', `${reqData.key}_report.csv`);
    }

    document.body.appendChild(downloadLink);
    downloadLink.click();

    document.body.removeChild(downloadLink);
    window.URL.revokeObjectURL(url);
  }

  ngOnDestroy() {
    this.ref?.close();

    this.subscriptions.forEach((subscription) => {
      if (subscription) {
        subscription.unsubscribe();
      }
    });
  }
}
