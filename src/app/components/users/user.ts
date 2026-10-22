import { Component, OnInit, OnDestroy, input, output, inject, signal } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Subscription, debounceTime } from 'rxjs';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { StorageService } from '../../shared/services/storage.service';
import { CommonService } from '../../shared/services/common.service';
import { ConfirmationService } from 'primeng/api';
import { AddUser } from './add-user/add-user';
import { UserService } from './user.service';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';
import { CustomerService } from '../customers/customers.service';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../products/products.service';

@Component({
  selector: 'app-users',
  imports: [AppCommonModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './user.html',
  styleUrl: './user.scss',
})
export class User implements OnInit, OnDestroy {
  private dialogService = inject(DialogService);
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private userService = inject(UserService);
  private loader = inject(HttpLoaderService);
  private fb = inject(FormBuilder);
  private customerService = inject(CustomerService);

  from = input<string>('');
  submitEvent = output<any>();
  preEvent = output<any>();

  form: FormGroup;
  customers: any[] = [];
  products: any[] = [];

  deferred = input(false);
  initialPendingUsers = input<any[]>([]);
  pendingUsersChanged = output<any[]>();

  pendingUsers: any[] = [];

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];
  popup = false;
  endDateUpdate: Date | null = null;

  allColumnsSelected: boolean = false;
  someColumnsSelected: boolean = false;

  viewVisible = false;
  selectedUser = signal<any | null>(null);
  orgUsers = signal<any[]>([]);
  orgUsersLoading = signal(false);

  isViewMode = false;
  filterDialog = false;
  statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];
  selectedColumns: any[] = [];

  mode = input<'add' | 'view' | 'update'>('add');

  visible = false;
  rowPerPage = [10, 20, 50];
  first = signal(0);
  pageSize = 10;
  limit = 10;
  offset = 0;
  currentPage = 1;
  selectedUserProducts: any[] = [];
  currentRowData: any;
  tableColumns: any[] = [];
  filteredTableColumns: any[] = [];
  sortField = '';
  sortOrder = 1;
  availableRealms = input<any[]>([]);
  showRealm = input(true);

  data = signal<any[]>([]);
  totalRecords = signal(0);
  loading = signal(false);

  identityRoleId = input<string | null>(null);
  hasSqlguru = input(false);

  constructor() {
    this.form = this.fb.group({
      username: [''],
      firstname: [''],
      email: [''],
      customer: [],
      products: [],
      status: [''],
      start_date: [''],
      end_date: [''],
      createdBy: [''],
      createdAt: [''],
      updatedBy: [''],
      updatedAt: [''],
    });
  }
  ngOnInit() {
    this.subscriptions.push(
      this.route.params.subscribe((params) => {
        this.isViewMode = params['id'] === 'view';
      }),
    );

    if (this.from() !== 'customer') {
      this.getAllCustomers();
      this.getAllProducts();
      this.tableColumns = [
        { name: '#', key: 'sno', width: '4%', selected: true },
        { name: 'Username', key: 'username', width: '8%', selected: false },
        { name: 'First Name', key: 'firstname', width: '8%', selected: true },
        { name: 'Email', key: 'email', width: '8%', selected: true },
        { name: 'Products', key: 'products', width: '8%', selected: true },
        { name: 'Customer', key: 'customer', width: '8%', selected: true },
        { name: 'Start Date', key: 'start_date', width: '8%', selected: false },
        { name: 'End Date', key: 'end_date', width: '8%', selected: true },
        { name: 'Created by', key: 'createdBy', width: '8%', selected: false },
        { name: 'Created at', key: 'createdAt', width: '8%', selected: false },
        { name: 'Status', key: 'status', width: '8%', selected: true },
        { name: 'Updated at', key: 'updatedAt', width: '8%', selected: false },
        { name: 'Updated by', key: 'updatedBy', width: '8%', selected: false },
        { name: 'Actions', key: 'action', width: '6%', selected: true }
      ];
      
    this.filteredTableColumns = this.tableColumns.filter(c => c.key !== 'sno' && c.key !== 'action');
    this.selectedColumns = this.filteredTableColumns.filter(c => c.selected); 
    } else {
      this.tableColumns = [
        { name: '#', key: 'sno', width: '5%' },
        { name: 'First Name', key: 'firstname', width: '15%' },
        { name: 'Last Name', key: 'lastname', width: '15%' },
        { name: 'Username', key: 'username', width: '15%' },
        { name: 'Email', key: 'email', width: '15%' },
        { name: 'Realm', key: 'realm', width: '20%' },
        { name: 'Start Date', key: 'start_date', width: '10%' },
        { name: 'End Date', key: 'end_date', width: '10%' },
        { name: 'Action', key: 'action', width: '10%' },
      ];
       if (!this.showRealm()) {
        this.tableColumns = this.tableColumns.filter((c) => c.key !== 'realm');
      }
    }

    if (this.deferred()) {
      this.pendingUsers = [...this.initialPendingUsers()];
      this.syncPendingUsersToTable();
      return;
    }

    this.subscriptions.push(
      this.form.valueChanges.pipe(debounceTime(300)).subscribe(() => {
        this.pageChange({ first: 0, rows: 20 });
      }),
    );

    this.getList();
  }

  getProductName(productId: string): string {
    if (!productId || !this.products.length) return '-';
    const prod = this.products.find((p) => p._id === productId);
    return prod ? prod.name : '-';
  }

  getAllProducts() {
    this.subscriptions.push(
      this.productService.getAll(null).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.products = resData.data.products;
          } else {
            this.commonService.showError('Products', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Products',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
      }),
    );
  }

  getAllCustomers() {
    this.subscriptions.push(
      this.customerService.getAll().subscribe({
        next: (resData) => {
          if (resData.status) {
            this.customers = resData.data.customer;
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
      }),
    );
  }

  isColumnSelected(col: any): boolean {
    return this.selectedColumns.some((c: any) => c.key === col.key);
  }
  
  private applyColumnSelection(selected: any[]) {
    const selectedKeys = new Set(selected.map((c: any) => c.key));
    this.tableColumns.forEach((col) => {
      col.selected = col.key === 'sno' || col.key === 'action' || selectedKeys.has(col.key);
    });
  }

  onColumnSelectionChange(event: any) {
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

  getList() {
    const reqData = {
      username: this.form.get('username')?.value,
      firstname: this.form.get('firstname')?.value,
      email: this.form.get('email')?.value,
      products: this.form.get('products')?.value?.length ? this.form.get('products')?.value : null,
      status: this.form.get('status')?.value,
      startDate: this.form.get('start_date')?.value,
      endDate: this.form.get('end_date')?.value,
      createdBy: this.form.get('createdBy')?.value,
      createdAt: this.form.get('createdAt')?.value,
      updatedBy: this.form.get('updatedBy')?.value,
      updatedAt: this.form.get('updatedAt')?.value,
      limit: this.limit,
      offset: this.offset,
      customer:
        this.from() === 'customer'
          ? localStorage.getItem('CustomerID')
          : this.form.get('customer')?.value,
    };

    this.loading.set(true);
    this.subscriptions.push(
      this.userService.getList(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            const rows = (resData.data.users ?? resData.data.user ?? []).map((u: any) => ({
              ...u,
              realm: (u.sod_properties?.realm ?? u.realm ?? []).filter((r: any) => r && !r.deleted),
            }));
            this.totalRecords.set(resData.data.total);
            this.data.set(rows);
          } else {
            this.commonService.showError('Users', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Users',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loading.set(false),
      }),
    );
  }

statusChange(ev: any, data: any) {
  if (!ev.checked) {
    this.updateStatus(data._id, false);
    return;
  }

  const expired = data.end_date && new Date(data.end_date).getTime() < Date.now();
  if (expired) {
    this.currentRowData = data;
    this.endDateUpdate = null;
    this.popup = true;
  } else {
    this.updateStatus(data._id, true);
  }
}

  saveEndDate() {
    if (this.endDateUpdate && this.currentRowData) {
      const currentDate = new Date();
      const endDate = new Date(this.endDateUpdate);

      if (endDate < currentDate) {
        this.commonService.showError('Error', 'Please Select Valid End Date');
      } else {
        this.updateStatus(this.currentRowData._id, true, this.endDateUpdate);
        this.popup = false;
      }
    }
  }

  private updateStatus(userId: string, status: boolean, endDate?: any) {
    this.subscriptions.push(
      this.userService.updateUserStatus(userId, status, endDate).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Users', resData.message);
          } else {
            this.commonService.showError('Users', resData.message);
          }
          this.getList();   
        },
        error: (err) => {
          this.commonService.showError(
            'Users',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
          this.getList();
        },
      }),
    );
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
      accept: () => this.delete(_id),
    });
  }
  getAllProductNames(products: any[]): string {
    return products.map((product) => product.name).join(', ');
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
      if (this.sortField === 'createdAt' || this.sortField === 'updatedAt') {
        return (new Date(value1).getTime() - new Date(value2).getTime()) * this.sortOrder;
      }
      if (typeof value1 === 'number' && typeof value2 === 'number') {
        return (value1 - value2) * this.sortOrder;
      }
      return (
        String(value1).toLowerCase().localeCompare(String(value2).toLowerCase()) * this.sortOrder
      );
    });
    this.data.set(sortedData);
  }

  delete(id: string) {
    this.loading.set(true);
    this.subscriptions.push(
      this.userService.delete({ _id: id }).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Users', 'Deleted successfully');
            this.getList();
          } else {
            this.commonService.showError('Users', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Users',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loading.set(false),
      }),
    );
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

  getSelectedColumnsLabel(): string {
    if (!this.selectedColumns?.length) return '';
    return `${this.selectedColumns.length} column${this.selectedColumns.length > 1 ? 's' : ''} selected`;
  }
  showDialog(dialogFor: string, data: any = {}) {
    const dataForModal = {
      ...data,
      mode: dialogFor,
      availableRealms: this.availableRealms(),
      showRealm: this.showRealm(),
      pendingEmails: this.deferred()
        ? this.pendingUsers
            .filter((u) => u._tempId !== data._tempId)
            .map((u) => (u.email ?? '').toLowerCase())
        : [],
    };

    this.ref = this.dialogService.open(AddUser, {
      header: `${dialogFor} User`,
      width: '50vw',
      modal: true,
      closable: true,
      maximizable: false,
      data: dataForModal,
    });

    this.ref?.onClose.subscribe((formData: any) => {
      if (!formData) return;
      if (this.deferred()) {
        formData.mode === 'Update'
          ? this.updatePendingUser(data._tempId, formData)
          : this.addPendingUser(formData);
        return;
      }
      if (formData.mode === 'Add') this.create(formData);
      else if (formData.mode === 'Update') this.update(formData);
    });
  }

  private updatePendingUser(tempId: string, formData: any) {
    this.pendingUsers = this.pendingUsers.map((u) =>
      u._tempId === tempId ? { ...formData, _tempId: tempId } : u,
    );
    this.syncPendingUsersToTable();
    this.pendingUsersChanged.emit(this.pendingUsers);
  }

  private addPendingUser(formData: any) {
    this.pendingUsers = [...this.pendingUsers, { ...formData, _tempId: crypto.randomUUID() }];
    this.syncPendingUsersToTable();
    this.pendingUsersChanged.emit(this.pendingUsers);
  }

  removePendingUser(tempId: string) {
    this.pendingUsers = this.pendingUsers.filter((u) => u._tempId !== tempId);
    this.syncPendingUsersToTable();
    this.pendingUsersChanged.emit(this.pendingUsers);
  }

  private syncPendingUsersToTable() {
    const rows = this.pendingUsers.map((u) => ({
      ...u,
      firstname: u.firstName,
      lastname: u.lastName,
      start_date: u.startDate,
      end_date: u.endDate,
      realm: (u.realm ?? [])
        .map((id: string) => this.availableRealms().find((r) => r._id === id))
        .filter(Boolean),
    }));
    this.data.set(rows);
    this.totalRecords.set(rows.length);
  }

  create(data: any) {
    const reqData = {
      firstname: data.firstName,
      lastname: data.lastName,
      username: data.username,
      realm: JSON.stringify(data.realm),
      start_date: data.startDate,
      end_date: data.endDate,
      email: data.email,
      customer: data.customerID,
      permissions: data.permissions,
      superUserId: this.storageService.getUser()?._id,
      sqlguru_properties: this.hasSqlguru()
        ? JSON.stringify({ userType: 'organization' })
        : null,
      identity_properties: this.identityRoleId()
        ? JSON.stringify({ roleId: this.identityRoleId() })
        : null,
    };

    this.loader.show();
    this.subscriptions.push(
      this.userService.create(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Users', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Users', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Users',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  update(data: any) {
    const reqData = {
      firstname: data.firstName,
      lastname: data.lastName,
      username: data.username,
      realm: JSON.stringify(data.realm),
      start_date: data.startDate,
      end_date: data.endDate,
      email: data.email,
      customer: data.customerID,
      permissions: data.permissions,
      superUserId: this.storageService.getUser()?._id,
      _id: data._id,
    };

    this.loader.show();
    this.subscriptions.push(
      this.userService.update(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Users', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Users', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Users',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  resetSearch() {
    this.form.reset();
  }
  pageChange(ev: any) {
    this.limit = ev.rows;
    this.offset = ev.first;
    this.first.set(ev.first);
    this.getList();
  }
  goToNext() {
    if (this.deferred()) {
      if (!this.pendingUsers.length) {
        this.commonService.showError(
          'Validation Failed',
          'Please create at least one User before completing.',
        );
        return;
      }
      this.submitEvent.emit(this.pendingUsers);
      return;
    }

    if (this.loading()) {
      return;
    }
    if (!this.data() || this.data().length === 0) {
      this.commonService.showError(
        'Validation Failed',
        'Please create at least one User before completing.',
      );
      return;
    }
    this.submitEvent.emit('complete');
  }
  goToPre() {
    this.preEvent.emit('realm');
  }
  openFilterDialog() {
    this.filterDialog = !this.filterDialog;
  }

  ngOnDestroy() {
    this.ref?.close();
    this.subscriptions.forEach((sub) => sub?.unsubscribe());
  }

  get productsControl() {
    return this.form.get('products');
  }

  allProductsSelected(): boolean {
    const selected = this.productsControl?.value ?? [];
    return this.products.length > 0 && selected.length === this.products.length;
  }

  someProductsSelected(): boolean {
    const selected = this.productsControl?.value ?? [];
    return selected.length > 0 && !this.allProductsSelected();
  }

  isProductSelected(product: any): boolean {
    const selected = this.productsControl?.value ?? [];
    return selected.includes(product._id);
  }

  onToggleAllProducts(checked: boolean) {
    this.productsControl?.setValue(checked ? this.products.map((p) => p._id) : []);
  }

  selectedProductsLabel(): string {
    const selected = this.productsControl?.value ?? [];
    if (selected.length === 0) return '';
    if (selected.length > 3) {
      return `${selected.length} items selected`;
    }
    return selected
      .map((id: string) => this.products.find((p) => p._id === id)?.name)
      .filter(Boolean)
      .join(', ');
  }

  openUserDetails(row: any) {
    this.selectedUser.set(row);
    this.orgUsers.set([]);
    this.viewVisible = true;
    if (row.sqlguru_properties?.userType === 'organization') {
      this.loadOrgUsers(row._id);
    }
  }

  private loadOrgUsers(orgId: string) {
    this.orgUsersLoading.set(true);
    this.subscriptions.push(
      this.userService.getOrganizationUsers(orgId).subscribe({
        next: (res) => {
          if (res.status) this.orgUsers.set(res.data.users ?? []);
          else this.commonService.showError('Organization Users', res.message);
        },
        error: (err) =>
          this.commonService.showError(
            'Organization Users',
            err.error?.message ?? 'Something went wrong, Please try again!',
          ),
        complete: () => this.orgUsersLoading.set(false),
      }),
    );
  }

  getInitials(u: any): string {
    const f = (u?.firstname || '').trim().charAt(0);
    const l = (u?.lastname || '').trim().charAt(0);
    return (f + l).toUpperCase() || (u?.username || '?').charAt(0).toUpperCase();
  }

  closeDetails() {
    this.viewVisible = false;
  }
}
