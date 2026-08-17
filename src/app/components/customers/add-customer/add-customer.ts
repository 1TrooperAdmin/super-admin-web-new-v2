import { Component, OnInit, OnDestroy, output, inject } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CommonService } from '../../../shared/services/common.service';
import { CustomerService } from '../customers.service';
import { Subscription, debounceTime } from 'rxjs';
import { ProductService } from '../../products/products.service';
import { StorageService } from '../../../shared/services/storage.service';
import { HttpLoaderService } from '../../../shared/components/http-loader/http-loader.service';
import { ActivatedRoute } from '@angular/router';
@Component({
  selector: 'app-add-customer',
  imports: [AppCommonModule],
  templateUrl: './add-customer.html',
  styleUrl: './add-customer.scss',
})
export class AddCustomer implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private commonService = inject(CommonService);
  private customerService = inject(CustomerService);
  private productService = inject(ProductService);
  private storageService = inject(StorageService);
  private loader = inject(HttpLoaderService);
  private route = inject(ActivatedRoute);

  submitEvent = output<any>();
  cancelEvent = output<void>();
  private subscriptions: Subscription[] = [];

  form: FormGroup;
  mode: 'Add' | 'Update' | 'View' = 'Add';
  formSubmitted = false;
  products: any[] = [];
  formData: any;
  countries: any[] = [{ _id: '1', name: 'India' }];

  customerErrors: string[] = [];
  allowDataSources = [
    { name: 'Yes', key: 'YES' },
    { name: 'No', key: 'NO' },
  ];
  customerDetails: any;

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group({
      customerID: [''],
      customerName: ['', Validators.required],
      contactPerson: ['', Validators.required],
      emailID: ['', Validators.required],
      phoneNo: [''],
      mobileNo: [''],
      websiteURL: [''],
      country: ['', Validators.required],
      address: ['', Validators.required],
      city: ['', Validators.required],
      state: ['', Validators.required],
      pincode: ['', Validators.required],
      allowDatasource: ['NO', [Validators.required]],
      enableSAML: [false],
      entryPoint: [''],
      issuer: [''],
      callbackUrl: [''],
      cert: [''],
      redirectUrlDev: [''],
      redirectUrlUat: [''],
      redirectUrlProd: [''],
      products: [[], [Validators.required]],
      status: [true, [Validators.required]],
      _id: [''],
      mode: [this.mode],
    });

    this.products = [
      { name: 'New York', code: 'NY', _id: '1' },
      { name: 'Rome', code: 'RM', _id: '2' },
      { name: 'London', code: 'LDN', _id: '3' },
      { name: 'Istanbul', code: 'IST', _id: '4' },
      { name: 'Paris', code: 'PRS', _id: '5' },
    ];

    this.subscriptions.push(
      this.form.get('enableSAML')!.valueChanges.subscribe((checked: boolean) => {
        checked ? this.addRequiredValidator() : this.removeRequiredValidator();
      }),
    );

    this.subscriptions.push(
      this.form
        .get('customerID')!
        .valueChanges.pipe(debounceTime(300))
        .subscribe(() => {
          if (this.mode === 'Add') this.checkCustomerID();
        }),
    );

    this.subscriptions.push(
      this.form
        .get('customerName')!
        .valueChanges.pipe(debounceTime(300))
        .subscribe(() => {
          if (this.mode === 'Add') this.checkCustomerName();
        }),
    );
  }

  setFormReadonly(readonly: boolean) {
    readonly ? this.form.disable() : this.form.enable();
  }

  async patchForm(data: any) {
    this.formData = data;

    this.form.patchValue({
      customerID: this.formData.customer_id,
      customerName: this.formData.name,
      contactPerson: this.formData.contact_person,
      emailID: this.formData.email,
      phoneNo: this.formData.phone,
      mobileNo: this.formData.mobile,
      websiteURL: this.formData.website,
      address: this.formData.address,
      country: this.formData.country,
      city: this.formData.city,
      state: this.formData.state,
      pincode: this.formData.pincode,
      allowDatasource: this.formData.allow_datasource,

      enableSAML: !!this.formData.is_saml,

      entryPoint: this.formData.saml_properties?.entry_point || '',
      issuer: this.formData.saml_properties?.issuer || '',
      callbackUrl: this.formData.saml_properties?.callback_url || '',
      cert: this.formData.saml_properties?.cert || '',

      redirectUrlDev: this.formData.saml_properties?.redirectUri?.dev || '',
      redirectUrlUat: this.formData.saml_properties?.redirectUri?.uat || '',
      redirectUrlProd: this.formData.saml_properties?.redirectUri?.prod || '',

      products: this.formData.products,
      status: this.formData.status,
      _id: this.formData._id,
      mode: this.mode,
    });
  }

  ngOnInit() {
    this.getProductsList();
    this.getCountryList();

    this.customerDetails = JSON.parse(localStorage.getItem('CustomerDetails') || '{}');

    this.subscriptions.push(
      this.route.params.subscribe((params) => {
        if (params['id'] === 'view') {
          this.mode = 'View';
          this.patchForm(this.customerDetails);
          this.form.disable();
        } else if (params['id'] === 'update') {
          this.mode = 'Update';
          this.patchForm(this.customerDetails);
        } else {
          this.mode = 'Add';
        }
      }),
    );
  }

  async submitForm() {
    this.formSubmitted = true;
    if (this.form.valid) {
      const formValue = this.form.getRawValue();
      const reqData = {
        customer_id: formValue.customerID,
        name: formValue.customerName,
        contact_person: formValue.contactPerson,
        email: formValue.emailID,
        phone: formValue.phoneNo,
        mobile: formValue.mobileNo,
        website: formValue.websiteURL,
        country: formValue.country,
        allow_datasource: formValue.allowDatasource,
        address: formValue.address,
        city: formValue.city,
        state: formValue.state,
        pincode: formValue.pincode,
        products: formValue.products,
        status: formValue.status,
        is_saml: formValue.enableSAML,
        saml_properties: {
          entry_point: formValue.entryPoint,
          issuer: formValue.issuer,
          callback_url: formValue.callbackUrl,
          cert: formValue.cert,
          redirectUri: {
            dev: formValue.redirectUrlDev,
            uat: formValue.redirectUrlUat,
            prod: formValue.redirectUrlProd,
          },
        },
        superUserId: this.storageService.getUser()?._id,
        _id: formValue._id,
        mode: 'Update',
      };

      if (this.mode === 'Add') {
        this.create(reqData);
      } else {
        this.update(reqData);
      }
    } else {
      this.markInvalidControls(this.form);
      this.commonService.showError('Validation Failed', 'Please enter valid data!');
    }
  }

  markInvalidControls(form: FormGroup, parentKey = '') {
    Object.keys(form.controls).forEach((key) => {
      const control = form.get(key);
      const controlName = parentKey ? `${parentKey}.${key}` : key;
      if (control instanceof FormGroup) {
        this.markInvalidControls(control, controlName);
      } else if (control?.invalid) {
        console.log('Invalid Field:', controlName, control.value, control.errors);
      }
    });
  }

  create(reqData: any) {
    this.loader.show();
    this.subscriptions.push(
      this.customerService.create(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            localStorage.setItem('CustomerID', resData.data._id);
            localStorage.setItem('CustomerDetails', JSON.stringify(resData.data));
            this.commonService.showSuccess('Customer', resData.message);
            this.goToNext();
          } else {
            this.commonService.showError('Customer', resData.message);
          }
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Customer',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
        complete: () => this.loader.hide(),
      }),
    );
  }

  update(reqData: any) {
    this.loader.show();
    this.subscriptions.push(
      this.customerService.update(reqData).subscribe({
        next: (resData) => {
          if (resData.status) {
            localStorage.removeItem('CustomerDetails');
            localStorage.setItem('CustomerDetails', JSON.stringify(resData.data));
            this.commonService.showSuccess('Customer', resData.message);
            this.goToNext();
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
        complete: () => this.loader.hide(),
      }),
    );
  }

  checkCustomerID() {
    const customerID = this.form.get('customerID')?.value;
    this.subscriptions.push(
      this.customerService.checkCustomerID({ customer_id: customerID }).subscribe({
        next: (resData) => {
          const idx = this.customerErrors.findIndex((e) => e === 'customer-id');
          if (resData.status) {
            if (idx !== -1) this.customerErrors.splice(idx, 1);
          } else {
            if (idx === -1) this.customerErrors.push('customer-id');
            this.commonService.showError('Validation', resData.message);
          }
        },
        error: (err) => {
          if (this.customerErrors.findIndex((e) => e === 'customer-id') === -1) {
            this.customerErrors.push('customer-id');
          }
          this.commonService.showError(
            'Validation',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
      }),
    );
  }

  checkCustomerName() {
    this.subscriptions.push(
      this.customerService
        .checkCustomerName({ name: this.form.get('customerName')?.value })
        .subscribe({
          next: (resData) => {
            const idx = this.customerErrors.findIndex((e) => e === 'customer-name');
            if (resData.status) {
              if (idx !== -1) this.customerErrors.splice(idx, 1);
            } else {
              if (idx === -1) this.customerErrors.push('customer-name');
              this.commonService.showError('Validation', resData.message);
            }
          },
          error: (err) => {
            if (this.customerErrors.findIndex((e) => e === 'customer-name') === -1) {
              this.customerErrors.push('customer-name');
            }
            this.commonService.showError(
              'Validation',
              err.error?.message ?? 'Something went wrong, Please try again!',
            );
          },
        }),
    );
  }

  getProductsList() {
    this.subscriptions.push(
      this.productService.getProductsForDD().subscribe({
        next: (resData) => {
          if (resData.status) {
            this.products = resData.data.product;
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

  getCountryList() {
    this.subscriptions.push(
      this.customerService.getCountry().subscribe({
        next: (resData) => {
          if (resData.status) {
            this.countries = resData.data;
            if (this.mode !== 'Add') {
              setTimeout(() => {
                this.form.patchValue({ country: this.formData.country });
              }, 100);
            }
          } else {
            this.commonService.showError('Country', resData.message);
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Country',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
        },
      }),
    );
  }

  goToNext() {
    this.submitEvent.emit('realm');
  }

  addRequiredValidator(): void {
    [
      'entryPoint',
      'issuer',
      'callbackUrl',
      'cert',
      'redirectUrlDev',
      'redirectUrlUat',
      'redirectUrlProd',
    ].forEach((field) => {
      const control = this.form.get(field);
      control?.setValidators([Validators.required]);
      control?.updateValueAndValidity();
    });
  }

  removeRequiredValidator(): void {
    [
      'entryPoint',
      'issuer',
      'callbackUrl',
      'cert',
      'redirectUrlDev',
      'redirectUrlUat',
      'redirectUrlProd',
    ].forEach((field) => {
      const control = this.form.get(field);
      control?.clearValidators();
      control?.updateValueAndValidity();
    });
  }

  ngOnDestroy() {
    this.subscriptions.forEach((sub) => sub?.unsubscribe());
  }

  get productsControl() {
    return this.form.get('products');
  }

  allProductsSelected(): boolean {
    const selected = this.productsControl?.value ?? [];
    return this.products.length > 0 && selected.length === this.products.length;
  }

  cancel() {
    this.cancelEvent.emit();
  }

  back() {
    this.submitEvent.emit('customer');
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
}
