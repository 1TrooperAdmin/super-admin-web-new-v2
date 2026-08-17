import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { CommonService } from '../../../shared/services/common.service';
import { ProductService } from '../products.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-add-product',
  standalone: true,
  imports: [AppCommonModule],
  providers: [],
  templateUrl: './add-product.html',
  styleUrl: './add-product.scss',
})
export class AddProduct implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  public ref = inject(DynamicDialogRef);
  public config = inject(DynamicDialogConfig);
  private commonService = inject(CommonService);
  private productService = inject(ProductService);

  private subscriptions: Subscription[] = [];
  form: FormGroup;
  mode: string = 'Add';
  formSubmitted: boolean = false;

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group({
      productName: ['', Validators.required],
      description: [''],
      dataSourceURL: ['', [Validators.required, Validators.pattern('https?://.+')]],
      baseURL: ['', [Validators.required, Validators.pattern('https?://.+')]],
      amazonS3URL: ['', [Validators.required, Validators.pattern('https?://.+')]],
      webURL: ['', [Validators.required, Validators.pattern('https?://.+')]],
      _id: [''],
      mode: [''],
    });
  }

  ngOnInit(): void {
    const dataPassed = this.config.data;

    if (dataPassed) {
      this.mode = dataPassed.mode;

      if (dataPassed.mode === 'Update') {
        this.patchForm(dataPassed);
      } else if (dataPassed.mode === 'View') {
        this.patchForm(dataPassed);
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
      productName: data.name,
      mode: data.mode,
      description: data.desc,
      baseURL: data.api.base_url,
      dataSourceURL: data.api.ds_upload_url,
      amazonS3URL: data.api.s3_url,
      webURL: data.web.base_url,
      _id: data._id,
    });
  }

  checkProductName(): void {
    const productName = this.form.get('productName')?.value;

    if (!productName) {
      this.form.get('productName')?.setErrors(null);
      return;
    }

    const checkProductNameAPI = this.productService
      .checkProductName({ name: productName })
      .subscribe({
        next: (resData) => {
          if (resData.status) {
            this.form.get('productName')?.setErrors(null);
          } else {
            this.form.get('productName')?.setErrors({ unavailable: true });
          }
        },
        error: (err) => {
          this.commonService.showError(
            'Validation',
            err.error.message || 'Something went wrong, Please try again!',
          );
        },
      });

    this.subscriptions.push(checkProductNameAPI);
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => {
      if (subscription) {
        subscription.unsubscribe();
      }
    });
  }
}
