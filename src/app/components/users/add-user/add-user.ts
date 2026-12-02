import { Component, OnInit, OnDestroy, inject, DestroyRef, viewChild, signal } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { CommonService } from '../../../shared/services/common.service';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { UserService } from '../user.service';
import { ProductService } from '../../products/products.service';
import { Subscription } from 'rxjs';
import { RealmService } from '../../realm/realm.service';
import { RadioButtonModule } from 'primeng/radiobutton';
import { UserRoles } from '../user-roles/user-roles';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
@Component({
  selector: 'app-add-user',
  imports: [AppCommonModule, RadioButtonModule, UserRoles],
  templateUrl: './add-user.html',
  styleUrl: './add-user.scss',
})
export class AddUser implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  ref = inject(DynamicDialogRef);
  config = inject(DynamicDialogConfig);
  private commonService = inject(CommonService);
  private userService = inject(UserService);
  private productService = inject(ProductService);
  private realmService = inject(RealmService);

  private subscriptions: Subscription[] = [];

  form: FormGroup;
  mode: 'Add' | 'Update' | 'View' = 'Add';
  formSubmitted = false;

  products: any;
  realms: any[] = [];
  showRealm = true;

  private destroyRef = inject(DestroyRef);
  userRoleCmp = viewChild<UserRoles>('userRoleCmp');

  selectedRealms = signal<any[]>([]);
  sodProducts: any[] = [];
  customerSodAccess: any[] = [];
  sodAccess: any[] = [];
  realmOptional = false;

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group(
      {
        email: ['', [Validators.required, Validators.email]],
        username: ['', [Validators.required]],
        firstName: ['', [Validators.required]],
        lastName: [''],
        startDate: ['', [Validators.required]],
        endDate: ['', [Validators.required]],
        realm: [[], [Validators.required]],
        customerID: [localStorage.getItem('CustomerID') || ''],
        _id: [''],
        mode: [''],
      },
      {
        validators: this.dateRangeValidator,
      },
    );

    this.subscriptions.push(
      this.form.get('email')!.valueChanges.subscribe((value) => {
        this.form.patchValue({ username: value });
      }),
    );
  }


  get realmControl() {
    return this.form.get('realm');
  }

  allRealmsSelected(): boolean {
    const selected = this.realmControl?.value ?? [];
    return this.realms.length > 0 && selected.length === this.realms.length;
  }

  someRealmsSelected(): boolean {
    const selected = this.realmControl?.value ?? [];
    return selected.length > 0 && !this.allRealmsSelected();
  }

  isRealmSelected(realm: any): boolean {
    const selected = this.realmControl?.value ?? [];
    return selected.includes(realm._id);
  }

  onToggleAllRealms(checked: boolean) {
    this.realmControl?.setValue(checked ? this.realms.map((r: any) => r._id) : []);
  }

  selectedRealmsLabel(): string {
    const selected = this.realmControl?.value ?? [];
    if (selected.length === 0) return '';
    if (selected.length > 3) {
      return `${selected.length} items selected`;
    }
    return selected
      .map((id: string) => this.realms.find((r: any) => r._id === id)?.name)
      .filter(Boolean)
      .join(', ');
  }

  ngOnInit(): void {
    this.getProductsList();

    const dataPassed = this.config.data;
    this.showRealm = dataPassed?.showRealm !== false;
    this.realmOptional = this.showRealm && !!dataPassed?.hasIdentity;

      if (this.showRealm) {
        if (dataPassed?.availableRealms?.length) {
          this.realms = dataPassed.availableRealms;
        } else {
          this.getRealmList();
        }

      if (this.realmOptional) {
        this.form.get('realm')?.clearValidators();
        this.form.get('realm')?.updateValueAndValidity();
      }
      } else {
        this.realms = [];
        this.form.get('realm')?.clearValidators();
        this.form.get('realm')?.setValue([]);
        this.form.get('realm')?.updateValueAndValidity();
      }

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

    const data = this.config.data ?? {};
    this.sodProducts = data.sodProducts ?? [];
    this.customerSodAccess = data.customerSodAccess ?? [];
    this.sodAccess = data.sod_properties?.access ?? data.sodAccess ?? [];

    this.syncSelectedRealms();
    this.formAbsCtrl['realm'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.syncSelectedRealms());
  }

  // Realm ids in the form → realm objects (the access component needs each realm's product).
  private syncSelectedRealms(): void {
    const ids = (this.form.getRawValue().realm ?? []).map((r: any) => String(r?._id ?? r));
    this.selectedRealms.set((this.realms ?? []).filter((r: any) => ids.includes(String(r._id))));
  }

  setFormReadonly(readonly: boolean) {
    readonly ? this.form.disable() : this.form.enable();
  }

  dateRangeValidator(control: AbstractControl): ValidationErrors | null {
    const startDate = control.get('startDate')?.value;
    const endDate = control.get('endDate')?.value;

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      return { dateRangeError: true };
    }
    return null;
  }

  submitForm() {
    this.formSubmitted = true;

    if (!this.form.valid) {
      this.markFormGroupTouched(this.form);
      this.commonService.showError('Validation Failed', 'Please enter valid details!');
      return;
    }

    const sodError = this.userRoleCmp()?.getValidationError() ?? null;
    if (sodError) {
      this.commonService.showError('Role Access', sodError);
      return;
    }

    const { mode, ...formValue } = this.form.value;
    this.ref.close({
      ...formValue,
      mode,
      sodAccess: this.userRoleCmp()?.getAccess() ?? [],
    });
  }

  cancel() {
    this.ref.close();
  }

  getRealmIds(data: any) {
    return (data ?? []).map((realm: any) => realm?._id ?? realm);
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
      email: data.email,
      username: data.username,
      firstName: data.firstname,
      lastName: data.lastname,
      startDate: new Date(data.start_date),
      endDate: new Date(data.end_date),
      realm: this.getRealmIds(data.realm ?? []),
      mode: this.mode,
      _id: data._id,
    });
  }

  getProductsList() {
    this.subscriptions.push(
      this.productService.getProductsForDD().subscribe({
        next: (resData) => {
          if (resData.status) {
            this.products = resData.data;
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

  getRealmList() {
    this.subscriptions.push(
      this.realmService.getRealmsForDD({ customer: localStorage.getItem('CustomerID') }).subscribe({
        next: (resData) => {
          if (resData.status) {
            this.realms = resData.data;
            this.syncSelectedRealms();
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
      }),
    );
  }

  ngOnDestroy() {
    this.subscriptions.forEach((sub) => sub?.unsubscribe());
  }
}
