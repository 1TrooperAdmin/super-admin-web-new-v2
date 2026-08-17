import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { FormControl } from '@angular/forms';
import { Subscription, debounceTime } from 'rxjs';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { StorageService } from '../../../shared/services/storage.service';
import { CommonService } from '../../../shared/services/common.service';
import { ConfirmationService } from 'primeng/api';
import { HttpLoaderService } from '../../../shared/components/http-loader/http-loader.service';
import { AddEmail } from './add-email/add-email';
import { EmailService } from './email.service';

@Component({
  selector: 'app-email',
  standalone: true,
  imports: [AppCommonModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './email.html',
  styleUrl: './email.scss',
})
export class Email implements OnInit, OnDestroy {
  private emailService = inject(EmailService);
  public dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private loader = inject(HttpLoaderService);

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];

  first: number = 0;

  data = signal<any[]>([]);
  totalRecords = signal(0);
  loading = signal(false);

  rowPerPage = [10, 20, 50];
  totCount = 0;
  limit: number = 10;
  offset: number = 0;

  searchStr = new FormControl('');

  tableColumns: any = [
    { name: '#', key: 'sno', width: '5%' },
    { name: 'Name', key: 'name', width: '20%' },
    { name: 'Description', key: 'subject', width: '55%' },
    { name: 'Action', key: 'action', width: '20%' },
  ];

  ngOnInit() {
    this.getList();

    this.searchStr.valueChanges.pipe(debounceTime(300)).subscribe(() => {
      this.getList();
    });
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

    this.ref = this.dialogService.open(AddEmail, {
      header: `${dialogFor} Email`,
      width: '50vw',
      modal: true,
      closable: true,
      maximizable: false,
      data: dataForModal,
    });

    this.ref?.onClose.subscribe((data: any) => {
      data?.mode === 'Add' ? this.create(data) : data?.mode === 'Update' ? this.update(data) : null;
    });
  }

  create(data: any) {
    const reqData = {
      name: data.name,
      subject: data.subject,
      body: data.body,
      template_name: data.name.toUpperCase(),
      superUserId: this.storageService.getUser()?._id,
    };

    this.loader.show();
    const createApi = this.emailService.create(reqData).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.getList();
        } else {
          this.commonService.showError('Email', resData.message);
        }
      },
      error: (err) => {
        this.loader.hide();
        this.commonService.showError(
          'Email',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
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
      name: data.name,
      subject: data.subject,
      body: data.body,
      template_name: data.name.toUpperCase(),
      superUserId: this.storageService.getUser()?._id,
      _id: data._id,
    };

    this.loader.show();
    const updateApi = this.emailService.update(reqData).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.getList();
        } else {
          this.commonService.showError('Email', resData.message);
        }
      },
      error: (err) => {
        this.loader.hide();
        this.commonService.showError(
          'Email',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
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
    const deleteApi = this.emailService.delete({ _id: id }).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.commonService.showSuccess('Email', 'Deleted successfully');
          this.getList();
        } else {
          this.commonService.showError('Email', resData.message);
        }
      },
      error: (err) => {
        this.loader.hide();
        this.commonService.showError(
          'Email',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
      complete: () => {
        this.loader.hide();
      },
    });

    this.subscriptions.push(deleteApi);
  }

  getList() {
    const reqData = {
      name: this.searchStr.value,
      limit: this.limit,
      offset: this.offset,
    };

    this.loading.set(true);
    const getDataApi = this.emailService.getAll(reqData).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.totalRecords.set(resData.data.total);
          this.data.set(resData.data.emails);
        } else {
          this.commonService.showError('Email', resData.message);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.commonService.showError(
          'Email',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
      complete: () => {
        this.loading.set(false);
      },
    });

    this.subscriptions.push(getDataApi);
  }

  resetSearch() {
    this.searchStr.setValue('');
  }

  ngOnDestroy() {
    this.ref?.close();

    this.subscriptions.forEach((subscription) => {
      if (subscription) {
        subscription.unsubscribe();
      }
    });
  }

  pageChange(ev: any) {
    this.limit = ev.rows;
    this.offset = ev.first;
    this.getList();
  }
}
