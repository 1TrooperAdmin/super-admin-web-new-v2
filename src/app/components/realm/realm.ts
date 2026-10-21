import { Component, inject, signal, output, OnInit, OnDestroy, input } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { FormControl } from '@angular/forms';
import { Subscription, debounceTime } from 'rxjs';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { AddRealm } from './add-realm/add-realm';
import { StorageService } from '../../shared/services/storage.service';
import { CommonService } from '../../shared/services/common.service';
import { ConfirmationService } from 'primeng/api';
import { RealmService } from './realm.service';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-realm',
  imports: [AppCommonModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './realm.html',
  styleUrl: './realm.scss',
})
export class Realm implements OnInit, OnDestroy {
  private dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private realmService = inject(RealmService);
  private loader = inject(HttpLoaderService);
  private route = inject(ActivatedRoute);

  submitEvent = output<any>();
  preEvent = output<any>();

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];

  data = signal<any[]>([]);
  first = signal(0);
  totalRecords = signal(0);
  loading = signal(false);
  limit = signal(20);
  offset = signal(0);
  isViewMode = signal(false);

  embedded = input(false);

  deferred = input(false);
  initialRealms = input<any[]>([]);
  realmsChanged = output<any[]>();
  availableProducts = input<any[]>([]);
  rowPerPage = [20, 50, 100];
  searchStr = new FormControl('');

  tableColumns: any = [
    { name: '#', key: 'sno', width: '5%' },
    { name: 'Name', key: 'name', width: '20%' },
    { name: 'Start Date', key: 'start_date', width: '15%' },
    { name: 'End Date', key: 'end_date', width: '15%' },
    { name: 'Product', key: 'product', width: '20%' },
    { name: 'Action', key: 'action', width: '25%' },
  ];

  ngOnInit(): void {
    if (this.deferred()) {
      this.data.set(this.initialRealms());
      this.totalRecords.set(this.initialRealms().length);
      this.loading.set(false);
    } else {
      this.getList(); // existing server-backed behavior, unchanged
    }

    this.subscriptions.push(
      this.searchStr.valueChanges.pipe(debounceTime(300)).subscribe(() => {
        if (this.deferred()) return;
        this.offset.set(0);
        this.first.set(0);
        this.getList();
      }),
    );

    this.subscriptions.push(
      this.route.params.subscribe((params) => {
        this.isViewMode.set(params['id'] === 'view');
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
    const dataForModal = { mode: dialogFor, ...data, availableProducts: this.availableProducts() };

    this.ref = this.dialogService.open(AddRealm, {
      header: `${dialogFor} Realm`,
      width: '650px',
      contentStyle: { overflow: 'visible', 'max-height': 'none' },
      modal: true,
      closable: true,
      maximizable: false,
      data: dataForModal,
    });

    this.ref?.onClose.subscribe((formData: any) => {
      if (!formData) return;
      if (this.deferred()) {
        this.applyLocalChange(formData);
      } else if (formData.mode === 'Add') {
        this.create(formData);
      } else if (formData.mode === 'Update') {
        this.update(formData);
      }
    });
  }


  private applyLocalChange(formData: any) {
    const current = [...this.data()];
    const product =
      this.availableProducts().find((p) => p._id === formData.product) ?? formData.product;

    const normalized = {
      _id: formData._id || crypto.randomUUID(),
      name: formData.realmName,
      start_date: formData.startDate,
      end_date: formData.endDate,
      customer: formData.customerID,
      product,
    };

    if (formData.mode === 'Add') {
      current.push(normalized);
    } else {
      const idx = current.findIndex((r) => r._id === normalized._id);
      if (idx > -1) current[idx] = { ...current[idx], ...normalized };
    }

    this.data.set(current);
    this.totalRecords.set(current.length);
    this.realmsChanged.emit(current);
  }
  deleteLocal(id: string) {
    const current = this.data().filter((r) => r._id !== id);
    this.data.set(current);
    this.totalRecords.set(current.length);
    this.realmsChanged.emit(current);
  }

  create(data: any) {
    const reqData = {
      name: data.realmName,
      start_date: data.startDate,
      end_date: data.endDate,
      customer: data.customerID,
      product: data.product,
      superUserId: this.storageService.getUser()?._id,
    };

    this.loader.show();
    this.subscriptions.push(
      this.realmService.create(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Realm', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Realm', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Realm',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  update(data: any) {
    const reqData = {
      name: data.realmName,
      start_date: data.startDate,
      end_date: data.endDate,
      customer: data.customerID,
      product: data.product,
      superUserId: this.storageService.getUser()?._id,
      _id: data._id,
    };

    this.loader.show();
    this.subscriptions.push(
      this.realmService.update(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Realm', resData.message);
            this.getList();
          } else {
            this.commonService.showError('Realm', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Realm',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  delete(id: string) {
    this.loading.set(true);
    this.subscriptions.push(
      this.realmService.delete({ _id: id }).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.commonService.showSuccess('Realm', 'Deleted successfully');
            this.getList();
          } else {
            this.commonService.showError('Realm', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Realm',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loading.set(false),
      }),
    );
  }

  getList() {
    const reqData = {
      name: this.searchStr.value,
      limit: this.limit(),
      offset: this.offset(),
      customer: localStorage.getItem('CustomerID'),
    };

    this.loading.set(true);
    this.subscriptions.push(
      this.realmService.getList(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.totalRecords.set(resData.data.total);
            this.data.set(resData.data.realms);
          } else {
            this.commonService.showError('Realm', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Realm',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loading.set(false),
      }),
    );
  }

  resetSearch() {
    this.searchStr.setValue('');
  }

  ngOnDestroy() {
    this.ref?.close();
    this.subscriptions.forEach((sub) => sub.unsubscribe());
  }

  pageChange(ev: any) {
    this.limit.set(ev.rows);
    this.offset.set(ev.first);
    if (this.deferred()) return;
    this.getList();
  }

  goToNext() {
    if (this.loading()) {
      return;
    }
    if (!this.data() || this.data().length === 0) {
      this.commonService.showError(
        'Validation Failed',
        'Please create at least one Realm before proceeding.',
      );
      return;
    }
    this.submitEvent.emit('user');
  }
  goToPre() {
    this.preEvent.emit('customer');
  }
}
