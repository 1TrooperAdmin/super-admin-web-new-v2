import { Component, input, OnInit, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-sqlguru-setup',
  imports: [AppCommonModule],
  templateUrl: './sqlguru-setup.html',
  styleUrl: './sqlguru-setup.scss',
})
export class SqlguruSetup implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private subscriptions: Subscription[] = [];

  embedded = input(false);
  customerId = input.required<string>();
  customerName = input.required<string>();

  formSubmitted = false;
  form: FormGroup;

  constructor() {
    this.form = this.fb.group({
      organizationName: ['', Validators.required],
      username: ['', [Validators.required, Validators.email]],
      email: [{ value: '', disabled: true }],
      isActive: [true],
    });

    // email always mirrors username, field stays disabled
    this.subscriptions.push(
      this.form.get('username')!.valueChanges.subscribe((value) => {
        this.form.get('email')?.setValue(value, { emitEvent: false });
      }),
    );
  }

  ngOnInit() {}

  ngOnDestroy() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
  }

  markSubmitted() {
    this.formSubmitted = true;
  }

  get formAbsCtrl() {
    return this.form.controls;
  }

  /** organization_name/username/email are what gets stored on the customer
   *  under sqlguru_properties. clientKey/clientName mirror the customer's
   *  own id/name for reference and aren't separately editable. */
  getPayload() {
    const username = this.form.get('username')?.value;
    return {
      clientKey: this.customerId(),
      clientName: this.customerName(),
      organization_name: this.form.get('organizationName')?.value,
      username,
      email: username,
      is_active: this.form.get('isActive')?.value,
    };
  }
}