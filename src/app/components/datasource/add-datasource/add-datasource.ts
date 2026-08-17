import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription, debounceTime } from 'rxjs';
import { CustomerService } from '../../customers/customers.service';
import { CommonService } from '../../../shared/services/common.service';
import { RealmService } from '../../realm/realm.service';

@Component({
  selector: 'app-add-datasource',
  standalone: true,
  imports: [AppCommonModule],
  templateUrl: './add-datasource.html',
  styleUrl: './add-datasource.scss'
})
export class AddDatasource implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private customerService = inject(CustomerService);
  private commonService = inject(CommonService);
  private realmService = inject(RealmService);

  private subscriptions: Subscription[] = [];

  form: FormGroup;
  formSubmitted: boolean = false;

  customers: any[] = [];
  products: any[] = [];
  realms: any[] = [];

  data: any[] = [];
  uploadedFiles: any[] = [];
  tableColumns: any = [
    { name: "#", key: "sno", width: '5%' },
    { name: "Name", key: "name", width: '55%' },
    { name: "Size", key: "size", width: '20%' },
    { name: "Action", key: "action", width: '20%' },
  ];

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group({
      customer: ['', [Validators.required]],
      product: ['', [Validators.required]],
      realm: ['', [Validators.required]]
    });

    this.form.get('customer')?.valueChanges.pipe(
      debounceTime(300)
    ).subscribe((value) => {
      if (value !== null && value !== undefined && value !== '') {
        this.getCustomerByID(value);
      } else {
        this.products = [];
        this.realms = [];
      }
    });

    this.form.get('product')?.valueChanges.pipe(
      debounceTime(300)
    ).subscribe((value) => {
      if (value !== null && value !== undefined && value !== '') {
        this.getRealmList(value);
      } else {
        this.realms = [];
      }
    });
  }

  ngOnInit() {
    this.getAllCustomers();
  }

  getAllCustomers() {
    // NOTE: reads resData.data.customer — same unconfirmed shape as
    // Open Item #1 (customer.ts's getAllCustomers() reads resData.data
    // flat). This is now a 5th independent guess at the same endpoint
    // family. Left as-is pending the backend confirmation; don't add a
    // 6th guess elsewhere without resolving this first.
    const getAllCustomerApi = this.customerService.getAll().subscribe({
      next: resData => {
         if (resData.status) {
    this.customers = resData.data;   
  } else {
    this.commonService.showError('Customers', resData.message);
  }
      },
      error: err => {
        this.commonService.showError('Customers', err.error.message ? err.error.message : 'Something went wrong, Please try again!');
      },
      complete: () => { },
    });

    this.subscriptions.push(getAllCustomerApi);
  }

  getCustomerByID(id: string) {
    const getCustomerByIDApi = this.customerService.getByID(id).subscribe({
      next: resData => {
        if (resData.status) {
          this.products = resData.data.customer.products;
        } else {
          this.commonService.showError('Products', resData.message);
        }
      },
      error: err => {
        this.commonService.showError('Products', err.error.message ? err.error.message : 'Something went wrong, Please try again!');
      },
      complete: () => { },
    });

    this.subscriptions.push(getCustomerByIDApi);
  }

  getRealmList(customer: string) {
    const getRelmListApi = this.realmService.getRealmsForDD({ customer, product: this.form.get('product')?.value }).subscribe({
      next: resData => {
        if (resData.status) {
          this.realms = resData.data;
        } else {
          this.commonService.showError('Realm', resData.message);
        }
      },
      error: err => {
        this.commonService.showError('Realm', err.error.message ? err.error.message : 'Something went wrong, Please try again!');
      },
      complete: () => { },
    });

    this.subscriptions.push(getRelmListApi);
  }

  ngOnDestroy() {
    this.subscriptions.forEach(subscription => {
      if (subscription) {
        subscription.unsubscribe();
      }
    });
  }

  removeFile(ev: any, id: string) { }

  submitForm() { }

  async onFileSelect(event: any) {
    const file = event.files[0];
  }

  onFileRemove() { }
}