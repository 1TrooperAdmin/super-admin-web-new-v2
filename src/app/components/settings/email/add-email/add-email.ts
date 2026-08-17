import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../../../shared/common.module';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { CommonService } from '../../../../shared/services/common.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-add-email',
  standalone: true,
  imports: [AppCommonModule],
  templateUrl: './add-email.html',
  styleUrl: './add-email.scss'
})
export class AddEmail implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  public ref = inject(DynamicDialogRef);
  public config = inject(DynamicDialogConfig);
  private commonService = inject(CommonService);

  private subscriptions: Subscription[] = [];

  form: FormGroup;
  formSubmitted: boolean = false;
  mode: string = 'Add';

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group({
      name: ['', Validators.required],
      subject: ['', Validators.required],
      body: ['', [Validators.required]],
      _id: [''],
      mode: ['']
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

  setFormReadonly(readonly: boolean) {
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
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();

      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }

  patchForm(data: any) {
    this.form.patchValue({
      name: data.name,
      subject: data.subject,
      body: data.body,
      mode: data.mode,
      _id: data._id
    });
  }

  ngOnDestroy() {
    this.subscriptions.forEach(subscription => {
      if (subscription) {
        subscription.unsubscribe();
      }
    });
  }
}