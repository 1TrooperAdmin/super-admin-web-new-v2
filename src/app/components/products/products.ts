import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { ProductService } from './products.service';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { AddProduct } from './add-product/add-product';
import { StorageService } from '../../shared/services/storage.service';
import { CommonService } from '../../shared/services/common.service';
import { ConfirmationService } from 'primeng/api';
import { Subscription, debounceTime, finalize } from 'rxjs';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';

// PrimeNG Modules
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    AppCommonModule,
    ReactiveFormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    TooltipModule,
    ConfirmDialogModule,
  ],
  providers: [DialogService, ConfirmationService],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class Products implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  public dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private loader = inject(HttpLoaderService);

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];

  rowPerPage = [10, 20, 50];

  data = signal<any[]>([]);
  loading = signal(false);
  totCount = signal(0);

  searchStr = new FormControl('');

  tableColumns: any[] = [
    { name: '#', key: 'sno', width: '5%' },
    { name: 'Name', key: 'name', width: '20%' },
    { name: 'Description', key: 'desc', width: '55%' },
    { name: 'Action', key: 'action', width: '20%' },
  ];

  ngOnInit() {
    this.getList();

    const searchSub = this.searchStr.valueChanges.pipe(debounceTime(300)).subscribe(() => {
      this.getList();
    });

    this.subscriptions.push(searchSub);
  }

  deleteConfirm(event: Event, _id: string) {
    this.confirmationService.confirm({
      target: event.target as EventTarget,
      message: 'Do you want to delete this record?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.delete(_id);
      },
    });
  }

  addDialog(dialogFor: string) {
    this.showDialog(dialogFor);
  }

  editDialog(data: any, dialogFor: string) {
    this.showDialog(dialogFor, data);
  }

  viewDialog(data: any, dialogFor: string) {
    this.showDialog(dialogFor, data);
  }

  showDialog(dialogFor: string, data: any = {}) {
    const dataForModal = { mode: dialogFor, ...data };

    this.ref = this.dialogService.open(AddProduct, {
      header: `${dialogFor} Product`,
      width: '50vw',
      modal: true,
      closable: true,
      maximizable: false,
      data: dataForModal,
    });

    this.ref?.onClose.subscribe((data: any) => {
      if (data?.mode === 'Add') {
        this.create(data);
      } else if (data?.mode === 'Update') {
        this.update(data);
      }
    });
  }

  create(data: any) {
    const reqData = {
      name: data.productName,
      desc: data.description,
      api: {
        ds_upload_url: data.dataSourceURL,
        base_url: data.baseURL,
        s3_url: data.amazonS3URL,
      },
      web: {
        base_url: data.webURL,
      },
      superUserId: this.storageService.getUser()?._id,
      code: data.productName.toUpperCase(),
    };

    this.loader.show();
    const createApi = this.productService.create(reqData).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.getList();
        } else {
          this.commonService.showError('Products', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Products',
          err.error?.message || 'Something went wrong, Please try again!',
        );
      },
      complete: () => {
        this.loader.hide();
      },
    });

    this.subscriptions.push(createApi);
  }

  update(data: any) {
    const reqData = {
      name: data.productName,
      desc: data.description,
      api: {
        ds_upload_url: data.dataSourceURL,
        base_url: data.baseURL,
        s3_url: data.amazonS3URL,
      },
      web: {
        base_url: data.webURL,
      },
      superUserId: this.storageService.getUser()?._id,
      _id: data._id,
      code: data.productName.toUpperCase(),
    };

    this.loader.show();
    const updateApi = this.productService.update(reqData).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.commonService.showSuccess('Products', resData.message);
          this.getList();
        } else {
          this.commonService.showError('Products', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Products',
          err.error?.message || 'Something went wrong, Please try again!',
        );
      },
      complete: () => {
        this.loader.hide();
      },
    });

    this.subscriptions.push(updateApi);
  }

  delete(id: string) {
    this.loader.show();
    const deleteApi = this.productService.delete({ _id: id }).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.commonService.showSuccess('Products', 'Deleted successfully');
          this.getList();
        } else {
          this.commonService.showError('Products', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Products',
          err.error?.message || 'Something went wrong, Please try again!',
        );
      },
      complete: () => {
        this.loader.hide();
      },
    });

    this.subscriptions.push(deleteApi);
  }

  getList() {
    const reqData: any = {
      limit: 1000,
      offset: 0,
    };

    if (this.searchStr.value) {
      reqData.name = this.searchStr.value;
    }

    this.loading.set(true);
    const getDataApi = this.productService
      .getAll(reqData)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (resData) => {
          if (resData?.status) {
            this.data.set(resData.data?.products || []);
            this.totCount.set(resData.data?.total || this.data().length);
          } else {
            this.data.set([]);
            this.totCount.set(0);
            this.commonService.showError('Products', resData?.message);
          }
        },
        error: (err) => {
          this.data.set([]);
          this.totCount.set(0);
          this.commonService.showError(
            'Products',
            err.error?.message || 'Something went wrong, Please try again!',
          );
        },
      });

    this.subscriptions.push(getDataApi);
  }

  resetSearch() {
    this.searchStr.setValue('');
  }

  ngOnDestroy() {
    this.ref?.close();
    this.subscriptions.forEach((sub) => sub?.unsubscribe());
  }
}
