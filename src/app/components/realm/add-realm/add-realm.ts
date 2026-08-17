import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { CommonService } from '../../../shared/services/common.service';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  Validators,
  ValidationErrors,
} from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { Subscription } from 'rxjs';
import { CustomerService } from '../../customers/customers.service';

@Component({
  selector: 'app-add-realm',
  imports: [AppCommonModule],
  templateUrl: './add-realm.html',
  styleUrl: './add-realm.scss',
})
export class AddRealm implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  // Injected within a dialog's own content component, always non-null here —
  // the | null nullability from Open Item #4 applies to the *caller's*
  // stored ref (see realm.ts), not this injected instance.
  ref = inject(DynamicDialogRef);
  config = inject(DynamicDialogConfig);
  private commonService = inject(CommonService);
  private customerService = inject(CustomerService);

  private subscriptions: Subscription[] = [];

  form: FormGroup;
  mode: string = 'Add';
  formSubmitted: boolean = false;
  products: any;
  dataPassed: any;

  allowDataSources: any[] = [
    { name: 'Yes', key: 'YES' },
    { name: 'No', key: 'NO' },
  ];

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group(
      {
        realmName: ['', [Validators.required]],
        startDate: ['', [Validators.required]],
        endDate: ['', [Validators.required]],
        product: ['', [Validators.required]],
        allowDatasource: ['NO', [Validators.required]],
        customerID: [localStorage.getItem('CustomerID') || '', [Validators.required]],
        _id: [''],
        mode: [''],
      },
      {
        validators: this.dateRangeValidator,
      },
    );
  }

  ngOnInit(): void {
    this.getProductsList();

    this.dataPassed = this.config.data;

    if (this.dataPassed) {
      this.mode = this.dataPassed.mode;

      if (this.dataPassed.mode === 'Update') {
        this.patchForm(this.dataPassed);
      } else if (this.dataPassed.mode === 'View') {
        this.patchForm(this.dataPassed);
        this.setFormReadonly(true);
      } else {
        this.form.patchValue({ mode: this.mode });
      }
    }
  }

  setFormReadonly(readonly: boolean): void {
    readonly ? this.form.disable() : this.form.enable();
  }

  submitForm() {
    this.formSubmitted = true;
    if (this.form.valid) {
      this.ref.close(this.form.value);
    } else {
      this.markFormGroupTouched(this.form);
      this.commonService.showError('Validation Failed', 'Please enter valid details!');
    }
  }

  dateRangeValidator(control: AbstractControl): ValidationErrors | null {
    const startDate = control.get('startDate')?.value;
    const endDate = control.get('endDate')?.value;

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      return { dateRangeError: true };
    }

    return null;
  }

  cancel() {
    this.ref.close();
  }

  markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach((control) => {
      control.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }

  patchForm(data: any) {
    this.form.patchValue({
      realmName: data.name,
      startDate: new Date(data.start_date),
      endDate: new Date(data.end_date),
      customerID: data.customer,
      product: data.product,
      allowDatasource: data.allow_datasource,
      mode: data.mode,
      _id: data._id,
    });
  }

  getProductsList(): void {
    const customerID = localStorage.getItem('CustomerID');
    if (!customerID) {
      return;
    }

    this.subscriptions.push(
      this.customerService.getProducts({ customerID }).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.products = resData.data.customer.products;
            if (this.mode !== 'Add') {
              setTimeout(() => {
                this.form.patchValue({
                  product: this.dataPassed.product._id,
                });
              }, 100);
            }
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

  ngOnDestroy() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
  }
}
