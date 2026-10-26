import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Subscription, debounceTime } from 'rxjs';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ConfirmationService } from 'primeng/api';
import { TableLazyLoadEvent } from 'primeng/table';
import { AppCommonModule } from '../../shared/common.module';
import { StorageService } from '../../shared/services/storage.service';
import { CommonService } from '../../shared/services/common.service';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';
import { ProductService } from '../products/products.service';
import { classifyProductFamily } from '../../shared/utils/product-family.util';
import { RolesService } from './role-service';
import { AddRole } from './add-role/add-role';

@Component({
  selector: 'app-roles',
  imports: [AppCommonModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './roles.html',
  styleUrl: './roles.scss',
})
export class Roles implements OnInit, OnDestroy {
  private dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private rolesService = inject(RolesService);
  private productService = inject(ProductService);
  private loader = inject(HttpLoaderService);

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];

  data = signal<any[]>([]);
  totalRecords = signal(0);
  loading = signal(false);
  first = signal(0);
  limit = signal(20);
  rowPerPage = [20, 50, 100];

  /** SOD products only: roles are SOD menus. */
  products = signal<any[]>([]);

  searchStr = new FormControl('');
  productFilter = new FormControl<string | null>(null);

  tableColumns = [
    { name: '#', key: 'sno', width: '6%' },
    { name: 'Role Name', key: 'name', width: '30%' },
    { name: 'Role Code', key: 'code', width: '24%' },
    { name: 'Products', key: 'products', width: '25%' },
    { name: 'Action', key: 'action', width: '15%' },
  ];

  ngOnInit(): void {
    this.getProducts();

    this.subscriptions.push(
      this.searchStr.valueChanges.pipe(debounceTime(300)).subscribe(() => this.reload()),
      this.productFilter.valueChanges.subscribe(() => this.reload()),
    );
    // The first page is requested by the table's (onLazyLoad).
  }

  /* ---------- Table ---------- */

  onLazyLoad(event: TableLazyLoadEvent) {
    this.first.set(event.first ?? 0);
    this.limit.set(event.rows ?? this.limit());
    this.getList();
  }

  /** Back to page 1 after a search or filter change. */
  private reload() {
    this.first.set(0);
    this.getList();
  }

  getList() {
    const reqData = {
      name: this.searchStr.value || '',
      product: this.productFilter.value || null,
      limit: this.limit(),
      offset: this.first(),
    };

    this.loading.set(true);
    this.subscriptions.push(
      this.rolesService.getList(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.data.set(resData.data.roles ?? []);
            this.totalRecords.set(resData.data.total ?? 0);
          } else {
            this.commonService.showError('Roles', resData.message);
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.commonService.showError('Roles', err.error?.message ?? 'Something went wrong, Please try again!');
        },
        complete: () => this.loading.set(false),
      }),
    );
  }

  getProducts() {
    this.subscriptions.push(
      this.productService.getProductsForDD().subscribe({
        next: (resData: any) => {
          if (resData.status) {
            this.products.set(
              (resData.data?.product ?? [])
            );
          } else {
            this.commonService.showError('Products', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError('Products', err.error?.message ?? 'Something went wrong, Please try again!');
        },
      }),
    );
  }

  /* ---------- Dialog ---------- */

  addDialog() {
    this.showDialog('Add');
  }

  editDialog(row: any) {
    this.showDialog('Update', row);
  }

  viewDialog(row: any) {
    this.showDialog('View', row);
  }

  private showDialog(mode: 'Add' | 'Update' | 'View', row: any = {}) {
    this.ref = this.dialogService.open(AddRole, {
      header: `${mode === 'Update' ? 'Edit' : mode} Role`,
      width: '650px',
      contentStyle: { overflow: 'visible', 'max-height': 'none' },
      modal: true,
      closable: true,
      data: { ...row, mode, productOptions: this.products() },
    });

    this.ref?.onClose.subscribe((formData: any) => {
      if (!formData) return;
      formData.mode === 'Add' ? this.create(formData) : this.update(formData);
    });
  }

  /* ---------- CRUD ---------- */

  create(formData: any) {
    const reqData = {
      name: formData.name.trim(),
      code: formData.code.trim(),
      products: formData.products,
      isParent: formData.isParent,
      parentName: formData.parentName,
      childRoleIds: formData.childRoleIds,
      superUserId: this.storageService.getUser()?._id,
    };

    this.loader.show();
    this.subscriptions.push(
      this.rolesService.create(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Role', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Role', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError('Role', err.error?.message ?? 'Something went wrong, Please try again!');
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  update(formData: any) {
    // Role code is deliberately not sent: it can't change after creation.
    const reqData = {
      _id: formData._id,
      name: formData.name.trim(),
      products: formData.products,
      superUserId: this.storageService.getUser()?._id,
      isParent: formData.isParent,
      parentName: formData.parentName,
      childRoleIds: formData.childRoleIds,
    };

    this.loader.show();
    this.subscriptions.push(
      this.rolesService.update(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Role', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Role', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError('Role', err.error?.message ?? 'Something went wrong, Please try again!');
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  deleteConfirm(event: Event, row: any) {
    this.confirmationService.confirm({
      target: event.target as EventTarget,
      message: `Delete the role "${row.name}"? Customers and users that have it will lose access to this menu.`,
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => this.delete(row._id),
    });
  }

  delete(id: string) {
    this.loading.set(true);
    this.subscriptions.push(
      this.rolesService.delete({ _id: id }).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Role', 'Deleted successfully');
            // If the last row of a page was deleted, step back a page
            if (this.data().length === 1 && this.first() > 0) {
              this.first.set(Math.max(0, this.first() - this.limit()));
            }
            this.getList();
          } else {
            this.loading.set(false);
            this.commonService.showError('Role', resData.message);
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.commonService.showError('Role', err.error?.message ?? 'Something went wrong, Please try again!');
        },
      }),
    );
  }

  resetFilters() {
    this.searchStr.setValue('', { emitEvent: false });
    this.productFilter.setValue(null, { emitEvent: false });
    this.reload();
  }

  productNames(row: any): string {
    return (row.products ?? []).map((p: any) => p?.name).filter(Boolean).join(', ');
  }

  ngOnDestroy() {
    this.ref?.close();
    this.subscriptions.forEach((sub) => sub.unsubscribe());
  }
}