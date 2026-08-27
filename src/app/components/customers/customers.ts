import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime } from 'rxjs';

import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { TableModule } from 'primeng/table';

import { AppCommonModule } from '../../shared/common.module';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';
import { CommonService } from '../../shared/services/common.service';
import { StorageService } from '../../shared/services/storage.service';
import { AddCustomer } from '../customers/add-customer/add-customer';
import { CustomerService } from './customers.service';

interface TableColumn {
  name: string;
  key: string;
  width: string;
  selected: boolean;
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [AppCommonModule, ConfirmDialogModule, TableModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './customers.html',
  styleUrl: './customers.scss',
})
export class Customers implements OnInit {
  private customerService = inject(CustomerService);
  dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private router = inject(Router);
  private loader = inject(HttpLoaderService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);
  ref: DynamicDialogRef | null = null;

  form: FormGroup;
  selectedColumns: TableColumn[] = [];
  filteredTableColumns: TableColumn[] = [];

  rowPerPage = [10, 20, 50];
  first = 0;
  limit = 10;
  offset = 0;
  searchStr = new FormControl('');
  statusFilter: string = 'all';
  tableColumns: TableColumn[] = [];
  filterDialog = false;

  data = signal<any[]>([]);
  totalRecords = signal(0);
  loading = signal(false);
  sortField = '';
  sortOrder = 1;

  statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];

  constructor() {
    this.form = this.fb.group({
      name: [''],
      contact_person: [''],
      email: [''],
      phone: [],
      status: [''],
      createdAt: [],
      createdBy: [],
      updatedAt: [''],
      updatedBy: [''],
    });

    this.tableColumns = [
      { name: '#', key: 'sno', width: '4%', selected: true },
      { name: 'Name', key: 'name', width: '10%', selected: true },
      { name: 'Contact Person', key: 'contact_person', width: '12%', selected: true },
      { name: 'Email', key: 'email', width: '10%', selected: true },
      { name: 'Contact', key: 'phone', width: '10%', selected: true },
      { name: 'Status', key: 'status', width: '10%', selected: false },
      { name: 'Created At', key: 'createdAt', width: '8%', selected: true },
      { name: 'Updated At', key: 'updatedAt', width: '8%', selected: false },
      { name: 'Created By', key: 'createdBy', width: '8%', selected: true },
      { name: 'Updated By', key: 'updatedBy', width: '8%', selected: false },
      { name: 'Action', key: 'action', width: '12%', selected: true },
    ];
   

    this.searchStr.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe(() => this.getList());

    this.form.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe(() => this.getList());
  }

  ngOnInit(): void {
    this.getList();
    this.selectedColumns = this.tableColumns.filter((column) => column.selected);
    this.filteredTableColumns = this.tableColumns.filter((column) => column.key !== 'sno');
  }

  openFilterDialog(): void {
    this.filterDialog = !this.filterDialog;
  }

  editDialog(data: any): void {
    localStorage.setItem('CustomerDetails', JSON.stringify(data));
    localStorage.setItem('CustomerID', data._id);
    this.router.navigate(['/customers/update']);
  }

  viewDialog(data: any): void {
    localStorage.setItem('CustomerDetails', JSON.stringify(data));
    localStorage.setItem('CustomerID', data._id);
    this.router.navigate(['/customers/view']);
  }

  addDialog(dialogFor: string): void {
    this.showDialog(dialogFor);
  }

  showDialog(dialogFor: string, data: any = {}): void {
    const dataForModal = { mode: dialogFor, ...data };

    this.ref = this.dialogService.open(AddCustomer, {
      header: `${dialogFor} Customer`,
      width: '50vw',
      modal: true,
      closable: true,
      maximizable: false,
      data: dataForModal,
    });

    this.ref?.onClose.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data: any) => {
      if (data) {
        if (data.mode === 'Add') {
          this.create(data);
        } else if (data.mode === 'Update') {
          this.update(data);
        }
      }
    });
  }

  create(data: any): void {
    const reqData = {
      name: data.customerName,
      contactPerson: data.contactPerson,
      email: data.email,
    };
    this.loader.show();
    this.customerService
      .create(reqData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resData) => {
          if (resData.status) {
            this.getList();
          } else {
            this.commonService.showError('Customers', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Customers',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      });
  }

  update(data: any): void {
    const reqData = {
      name: data.customerName,
      contactPerson: data.contactPerson,
      email: data.email,
      _id: data._id,
    };
    this.loader.show();
    this.customerService
      .update(reqData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resData) => {
          if (resData.status) {
            this.getList();
          } else {
            this.commonService.showError('Customers', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Customers',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      });
  }

  statusFilterChange(): void {
    this.getList();
  }

  getList(): void {
    const reqData = {
      name: this.form.get('name')?.value,
      contactPerson: this.form.get('contact_person')?.value,
      email: this.form.get('email')?.value,
      phone: this.form.get('phone')?.value,
      status: this.form.get('status')?.value || this.statusFilter,
      createdAt: this.form.get('createdAt')?.value,
      createdBy: this.form.get('createdBy')?.value,
      updatedAt: this.form.get('updatedAt')?.value,
      updatedBy: this.form.get('updatedBy')?.value,
      limit: this.limit,
      offset: this.offset,
    };
    this.loading.set(true);
    this.customerService
      .getList(reqData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resData) => {
          if (resData.status) {
            this.totalRecords.set(resData.data.total);
            this.data.set(resData.data.customers);
          } else {
            this.commonService.showError('Customers', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Customers',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loading.set(false),
      });
  }

  deleteConfirm(event: Event, _id: string): void {
    this.confirmationService.confirm({
      target: event.target as EventTarget,
      message: 'Do you want to delete this record?',
      header: 'Delete Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => this.delete(_id),
    });
  }

  delete(id: string): void {
    this.loading.set(true);
    this.customerService
      .delete({ _id: id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Customer', 'Deleted successfully');
            this.getList();
          } else {
            this.commonService.showError('Customer', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Customer',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loading.set(false),
      });
  }

  resetSearch(): void {
    this.searchStr.setValue('');
    this.statusFilter = 'all';
  }

  pageChange(ev: any): void {
    this.limit = ev.rows;
    this.offset = ev.first;
    this.getList();
  }

 onSort(event: any): void {
  this.sortField = event.field;
  this.sortOrder = event.order;
  const sortedData = [...this.data()].sort((a, b) => {
    const value1 = a[this.sortField];
    const value2 = b[this.sortField];
    if (value1 == null && value2 == null) return 0;
    if (value1 == null) return -1 * this.sortOrder;
    if (value2 == null) return 1 * this.sortOrder;
    // Date sorting
    if (
      this.sortField === 'createdAt' ||
      this.sortField === 'updatedAt'
    ) {
      return (
        (new Date(value1).getTime() - new Date(value2).getTime()) *
        this.sortOrder
      );
    }
    // Number sorting
    if (typeof value1 === 'number' && typeof value2 === 'number') {
      return (value1 - value2) * this.sortOrder;
    }
    // String sorting
    return (
      String(value1)
        .toLowerCase()
        .localeCompare(String(value2).toLowerCase()) * this.sortOrder
    );
  });

  this.data.set(sortedData);
}
  statusChange(ev: any, id: string): void {
    this.customerService
      .statusUpdate({ _id: id, status: ev.checked })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Customer', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Customer', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Customer',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
      });
  }

  isColumnSelected(col: any): boolean {
    return this.selectedColumns.some((c: any) => c.key === col.key);
  }

  private applyColumnSelection(selected: any[]) {
    const selectedKeys = new Set(selected.map((c: any) => c.key));
    this.tableColumns.forEach((col) => {
      col.selected = selectedKeys.has(col.key);
    });
  }

  onColumnSelectionChange(event: any): void {
    this.applyColumnSelection(event.value ?? this.selectedColumns);
  }

  onToggleAllColumns(checked: boolean) {
    this.selectedColumns = checked ? [...this.filteredTableColumns] : [];
    this.applyColumnSelection(this.selectedColumns);
  }

  get allColumnsSelectedGetter(): boolean {
    return this.selectedColumns.length === this.filteredTableColumns.length;
  }

  get someColumnsSelectedGetter(): boolean {
    return this.selectedColumns.length > 0 && !this.allColumnsSelectedGetter;
  }

  getSelectedColumnsLabel(): string {
    if (!this.selectedColumns?.length) return '';
    return `${this.selectedColumns.length} column${this.selectedColumns.length > 1 ? 's' : ''} selected`;
  }
}
