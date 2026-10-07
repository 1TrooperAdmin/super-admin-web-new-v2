import { Component, OnInit, OnDestroy, output, inject, input } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { AbstractControl, FormBuilder, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { PanelModule } from 'primeng/panel';
import { CommonService } from '../../../shared/services/common.service';
import { CustomerService } from '../customers.service';
import { Subscription, debounceTime, forkJoin } from 'rxjs';
import { ProductService } from '../../products/products.service';
import { StorageService } from '../../../shared/services/storage.service';
import { HttpLoaderService } from '../../../shared/components/http-loader/http-loader.service';
import { ActivatedRoute } from '@angular/router';
import {
  SSO_PROVIDERS,
  SsoProviderDef,
  URL_PATTERN,
  CALLBACK_PATTERN,
  certificateValidator,
  cleanCertificate,
  ssoProviderByCode,
} from '../../../config/sso-provider.config';

const HTTP_URL_PATTERN = /^https?:\/\/.+$/;
/** Provider assumed for customers saved with the old single-SAML format (is_saml / saml_properties). */
const LEGACY_SSO_PROVIDER = 'ONELOGIN';

@Component({
  selector: 'app-add-customer',
  imports: [AppCommonModule, PanelModule],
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
  countries: any[] = [];

  phoneMinLength = 0;
  phoneMaxLength = 15;

  customerErrors: string[] = [];

  customerDetails: any;
  initialValue = input<any>(null);

  /* ---------- SSO ---------- */
  readonly ssoProviders: SsoProviderDef[] = SSO_PROVIDERS;
  /** Keeps a provider's typed values if the admin unticks and re-ticks it. */
  private ssoGroupCache = new Map<string, FormGroup>();

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  constructor() {
    this.form = this.fb.group({
      customerID: ['', [Validators.required, Validators.pattern(/^\S+$/)]],
      customerName: ['', Validators.required],
      contactPerson: ['', Validators.required],
      emailID: ['', [Validators.required, Validators.email]],
      country: ['', Validators.required],
      dialCode: [{ value: '', disabled: true }],
      phoneNo: [{ value: '', disabled: true }],
      websiteURL: ['', Validators.pattern(HTTP_URL_PATTERN)],
      address: ['', Validators.required],
      city: ['', Validators.required],
      state: ['', Validators.required],
      pincode: ['', [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      enableSSO: [false],
      ssoProviders: [[] as string[]],
      ssoConfigs: this.fb.group({}),
      products: [[], [Validators.required]],
      status: [true, [Validators.required]],
      _id: [''],
      mode: [this.mode],
    });

    this.subscriptions.push(
      this.form.get('enableSSO')!.valueChanges.subscribe((checked: boolean) => {
        this.onSsoToggle(checked);
      }),
    );

    this.subscriptions.push(
      this.form.get('ssoProviders')!.valueChanges.subscribe((codes: string[]) => {
        this.syncSsoGroups(codes ?? []);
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
    this.subscriptions.push(
      this.form.get('country')!.valueChanges.subscribe((countryId: string) => {
        this.applyPhoneRulesForCountry(countryId);
      }),
    );

    this.onSsoToggle(false);
  }

  onPincodeInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/[^0-9]/g, '');

    if (digitsOnly !== input.value) {
      input.value = digitsOnly;
      this.form.get('pincode')?.setValue(digitsOnly, { emitEvent: false });
    }
  }

  onPincodeKeydown(event: KeyboardEvent) {
    const allowedKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'];
    if (allowedKeys.includes(event.key)) {
      return;
    }
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  applyPhoneRulesForCountry(countryId: string) {
    const phoneControl = this.form.get('phoneNo');
    const dialCodeControl = this.form.get('dialCode');

    if (!countryId) {
      // No country selected — keep phone disabled and clear any stale value
      phoneControl?.setValue('');
      phoneControl?.disable();
      dialCodeControl?.setValue('');
      phoneControl?.clearValidators();
      phoneControl?.updateValueAndValidity();
      return;
    }

    const selectedCountry = this.countries.find((c) => c._id === countryId);
    if (!selectedCountry || !phoneControl) {
      return;
    }

    this.phoneMinLength = selectedCountry.mobile_min_length ?? 0;
    this.phoneMaxLength = selectedCountry.mobile_max_length ?? 15;

    dialCodeControl?.setValue(selectedCountry.dial_code ?? '');

    const currentValue = (phoneControl.value ?? '').toString();
    if (currentValue.length > this.phoneMaxLength) {
      phoneControl.setValue(currentValue.slice(0, this.phoneMaxLength));
    }

    phoneControl.setValidators([
      Validators.required,
      Validators.pattern(/^[0-9]+$/),
      Validators.minLength(this.phoneMinLength),
      Validators.maxLength(this.phoneMaxLength),
    ]);
    // FIX: in View mode the phone field must stay read-only
    // (getCountryList runs after form.disable() and used to re-enable it).
    this.mode === 'View' ? phoneControl.disable() : phoneControl.enable();
    phoneControl.updateValueAndValidity();
  }

  applyPhoneValidatorsForCountry(countryId: string) {
    const selectedCountry = this.countries.find((c) => c._id === countryId);
    const phoneControl = this.form.get('phoneNo');

    if (!selectedCountry || !phoneControl) {
      return;
    }

    const minLen = selectedCountry.mobile_min_length ?? 0;
    const maxLen = selectedCountry.mobile_max_length ?? 15;

    phoneControl.setValidators([
      Validators.required,
      Validators.pattern(/^[0-9]+$/),
      Validators.minLength(minLen),
      Validators.maxLength(maxLen),
    ]);
    phoneControl.updateValueAndValidity();
  }

  setFormReadonly(readonly: boolean) {
    if (readonly) {
      this.form.disable();
      return;
    }
    this.form.enable();
    this.form.get('dialCode')?.disable();
    this.applyPhoneRulesForCountry(this.form.get('country')?.value);
    this.onSsoToggle(!!this.form.get('enableSSO')?.value);
  }

  capitalizeFirstLetter(event: Event, controlName: string) {
    const input = event.target as HTMLInputElement;
    const value = input.value;

    if (!value) {
      return;
    }

    const capitalized = value.charAt(0).toUpperCase() + value.slice(1);

    if (capitalized !== value) {
      input.value = capitalized;
      this.form.get(controlName)?.setValue(capitalized, { emitEvent: false });
    }
  }

  async patchForm(data: any) {
    this.formData = data;
    console.log(this.formData);

    this.form.patchValue({
      customerID: this.formData.customer_id,
      customerName: this.formData.name,
      contactPerson: this.formData.contact_person,
      emailID: this.formData.email,
      phoneNo: this.formData.phone,
      websiteURL: this.formData.website,
      address: this.formData.address,
      country: this.formData.country,
      city: this.formData.city,
      state: this.formData.state,
      pincode: this.formData.pincode,
      enableSSO: !!(this.formData.is_sso ?? this.formData.is_saml),
      products: (this.formData.products ?? []).map((p: any) => (typeof p === 'object' ? p._id : p)),
      status: this.formData.status,
      _id: this.formData._id,
      mode: this.mode,
    });

    this.patchSso(this.formData);
    this.applyPhoneRulesForCountry(this.formData.country);
  }

  ngOnInit() {
    this.customerDetails = JSON.parse(localStorage.getItem('CustomerDetails') || '{}');
    this.loader.show();

    // Load both dropdown lists first, then fill the form
    this.subscriptions.push(
      forkJoin({
        products: this.productService.getProductsForDD(),
        countries: this.customerService.getCountry(),
      }).subscribe({
        next: ({ products, countries }) => {
          if (products.status) this.products = products.data?.product ?? [];
          else this.commonService.showError('Products', products.message);

          if (countries.status) this.countries = countries.data ?? [];
          else this.commonService.showError('Country', countries.message);

          this.loader.hide();
          this.initMode();
        },
        error: (err) => {
          this.loader.hide();
          this.commonService.showError(
            'Customer',
            err.error?.message ?? 'Something went wrong, Please try again!',
          );
          this.initMode(); // still open the form, even if a list failed
        },
      }),
    );
  }

  /** Runs only after products and countries are loaded, so the dropdowns can match the saved IDs. */
  private initMode() {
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
          if (this.initialValue()) this.restoreDraft(this.initialValue());
        }
      }),
    );
  }

  private restoreDraft(v: any): void {
    const { ssoConfigs, dialCode, ...rest } = v;

    this.form.patchValue(rest);
    this.ssoConfigs.patchValue(ssoConfigs ?? {});

    this.applyPhoneRulesForCountry(v.country);
  }

  async submitForm() {
    this.formSubmitted = true;

    if (this.mode === 'Add' && this.customerErrors.length) {
      this.commonService.showError('Validation Failed', 'Customer ID or Customer Name already exists!');
      return;
    }

    if (!this.form.valid) {
      this.markInvalidControls(this.form);
      this.commonService.showError('Validation Failed', 'Please enter valid data!');
      return;
    }

    const formValue = this.form.getRawValue();
    const reqData = this.buildReqData(formValue);

    if (this.mode === 'Add') {
      // Use reqData in the parent: it's already in API format (is_sso, sso_properties.providers).
      this.submitEvent.emit({ formValue, reqData, products: formValue.products });
      return;
    }

    this.update(reqData);
  }

  private buildReqData(formValue: any) {
    return {
      customer_id: formValue.customerID,
      name: formValue.customerName,
      contact_person: formValue.contactPerson,
      email: formValue.emailID,
      phone: formValue.phoneNo,
      website: formValue.websiteURL,
      country: formValue.country,
      address: formValue.address,
      city: formValue.city,
      state: formValue.state,
      pincode: formValue.pincode,
      products: formValue.products,
      status: formValue.status,
      is_sso: formValue.enableSSO,
      sso_properties: {
        providers: formValue.enableSSO ? this.buildSsoProviders() : [],
      },
      superUserId: this.storageService.getUser()?._id,
      _id: formValue._id,
      mode: this.mode,
    };
  }

  markInvalidControls(form: FormGroup, parentKey = '') {
    Object.keys(form.controls).forEach((key) => {
      const control = form.get(key);
      const controlName = parentKey ? `${parentKey}.${key}` : key;
      if (control instanceof FormGroup) {
        this.markInvalidControls(control, controlName);
      } else if (control?.invalid) {
        control.markAsTouched();
        control.markAsDirty();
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
            this.goToNext(resData.data);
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
            this.goToNext(resData.data);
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


  onCustomerIDKeydown(event: KeyboardEvent): void {
  if (event.key === ' ') {
    event.preventDefault();
  }
}

onCustomerIDInput(event: Event): void {
  const input = event.target as HTMLInputElement;

  const valueWithoutSpaces = input.value.replace(/\s/g, '');

  if (input.value !== valueWithoutSpaces) {
    input.value = valueWithoutSpaces;

    this.form.get('customerID')?.setValue(valueWithoutSpaces, {
      emitEvent: true,
    });
  }
}

  getProductsList() {
    this.subscriptions.push(
      this.productService.getProductsForDD().subscribe({
        next: (resData) => {
          if (resData.status) {
            this.products = resData.data.product ?? [];

            const selected = this.form.get('products')?.value;
            if (selected?.length) {
              this.form.get('products')?.setValue([...selected], { emitEvent: false });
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

  onPhoneInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let digitsOnly = input.value.replace(/[^0-9]/g, '');

    if (digitsOnly.length > this.phoneMaxLength) {
      digitsOnly = digitsOnly.slice(0, this.phoneMaxLength);
    }

    if (digitsOnly !== input.value) {
      input.value = digitsOnly;
      this.form.get('phoneNo')?.setValue(digitsOnly, { emitEvent: false });
    }
  }

  onPhoneKeydown(event: KeyboardEvent) {
    const allowedKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'];
    if (allowedKeys.includes(event.key)) {
      return;
    }
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      return;
    }
    const input = event.target as HTMLInputElement;
    const currentDigits = input.value.replace(/[^0-9]/g, '');
    if (currentDigits.length >= this.phoneMaxLength) {
      event.preventDefault();
    }
  }

  getCountryList() {
    this.subscriptions.push(
      this.customerService.getCountry().subscribe({
        next: (resData) => {
          if (resData.status) {
            this.countries = resData.data;
            // if (this.mode !== 'Add') {
            //   setTimeout(() => {
            //     this.form.patchValue({ country: this.formData.country });
            //     this.applyPhoneRulesForCountry(this.formData.country);
            //   }, 100);
            // }
            const country = this.form.get('country')?.value;
            if (country) {
              const ctrl = this.form.get('country');
              ctrl?.setValue(null, { emitEvent: false });
              ctrl?.setValue(country, { emitEvent: false });
              this.applyPhoneRulesForCountry(country);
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

  goToNext(customer?: any) {
  const formValue = this.form.getRawValue();
  this.submitEvent.emit({
    formValue,
    reqData: this.buildReqData(formValue),
    products: formValue.products ?? [],
    customerId: customer?.customer_id ?? formValue.customerID,
    customerName: customer?.name ?? formValue.customerName,
  });
}

  get ssoConfigs(): FormGroup {
    return this.form.get('ssoConfigs') as FormGroup;
  }

  get selectedSsoProviders(): string[] {
    return this.form.get('ssoProviders')?.value ?? [];
  }

  get selectedProviderDefs(): SsoProviderDef[] {
    const selected = this.selectedSsoProviders;
    return this.ssoProviders.filter((p) => selected.includes(p.code));
  }

  providerName(code: string): string {
    return ssoProviderByCode(code)?.name ?? code;
  }

  ssoFieldError(code: string, key: string): string | null {
    const ctrl = this.ssoConfigs.get([code, key]);
    if (!ctrl?.errors || !(this.formSubmitted || ctrl.touched)) return null;

    const field = ssoProviderByCode(code)?.fields.find((f) => f.key === key);
    const label = field?.label ?? key;

    if (ctrl.errors['required']) return `${label} is required!`;
    if (ctrl.errors['certificate']) return 'Paste a valid Base64 / PEM certificate!';
    if (ctrl.errors['pattern']) {
      return field?.type === 'callback'
        ? 'Enter a path starting with / or a full URL'
        : 'Enter a valid URL (https://...)';
    }
    return null;
  }

  /** Replaces addRequiredValidator / removeRequiredValidator. */
  private onSsoToggle(on: boolean): void {
    const providersCtrl = this.form.get('ssoProviders')!;
    providersCtrl.setValidators(on ? [Validators.required] : []);
    providersCtrl.updateValueAndValidity({ emitEvent: false });

    if (this.mode === 'View') return;
    if (on) {
      this.ssoConfigs.enable({ emitEvent: false });
      this.disableFixedSsoFields(); // enable() also turns on fields marked `disabled` in the config
    } else {
      this.ssoConfigs.disable({ emitEvent: false });
    }
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  private disableFixedSsoFields(): void {
    Object.keys(this.ssoConfigs.controls).forEach((code) =>
      ssoProviderByCode(code)?.fields
        .filter((f) => f.disabled)
        .forEach((f) => this.ssoConfigs.get([code, f.key])?.disable({ emitEvent: false })),
    );
  }

  private syncSsoGroups(codes: string[]): void {
    const configs = this.ssoConfigs;

    Object.keys(configs.controls)
      .filter((code) => !codes.includes(code))
      .forEach((code) => {
        this.ssoGroupCache.set(code, configs.get(code) as FormGroup);
        configs.removeControl(code, { emitEvent: false });
      });

    codes
      .filter((code) => !configs.contains(code))
      .forEach((code) => {
        const group = this.ssoGroupCache.get(code) ?? this.buildProviderGroup(code);
        configs.addControl(code, group, { emitEvent: false });
      });

    configs.updateValueAndValidity();
  }

  /** Builds one provider's FormGroup from its field definitions in the config. */
  private buildProviderGroup(code: string): FormGroup {
    const def = ssoProviderByCode(code);
   const controls: Record<string, [{ value: string; disabled: boolean }, ValidatorFn[]]> = {};

    def?.fields.forEach((f) => {
      const validators: ValidatorFn[] = [];
      if (f.required) validators.push(Validators.required);
      if (f.type === 'url') validators.push(Validators.pattern(URL_PATTERN));
      if (f.type === 'callback') validators.push(Validators.pattern(CALLBACK_PATTERN));
      if (f.key === 'certificate') validators.push(certificateValidator);
      controls[f.key] = [{ value: f.defaultValue ?? '', disabled: !!f.disabled }, validators];
    });

    return this.fb.group(controls);
  }

  private buildSsoProviders() {
    return this.selectedSsoProviders.map((code) => {
      const values = this.ssoConfigs.get(code)?.getRawValue() ?? {};
      const provider: Record<string, string> = { provider: code };
      ssoProviderByCode(code)?.fields.forEach((f) => {
        const raw = (values[f.key] ?? '').toString();
        // Certificates pasted from JSON/.env contain literal \n and quotes: clean them before saving
        provider[f.key] = f.key === 'certificate' ? cleanCertificate(raw) : raw.trim();
      });
      return provider;
    });
  }

  private patchSso(data: any): void {
    let saved: any[] = data?.sso_properties?.providers ?? [];

    const legacy = data?.saml_properties;
    if (!saved.length && legacy?.entry_point) {
      saved = [
        {
          provider: LEGACY_SSO_PROVIDER,
          entry_point: legacy.entry_point,
          issuer: legacy.issuer,
          certificate: legacy.cert,
        },
      ];
    }

    // Triggers syncSsoGroups, which creates the provider FormGroups.
    this.form.get('ssoProviders')!.setValue(saved.map((s) => s.provider));

    saved.forEach((s) => {
      const def = ssoProviderByCode(s.provider);
      if (!def) return;
      const values: Record<string, string> = {};
      def.fields.forEach((f) => (values[f.key] = s[f.key] ?? f.defaultValue ?? ''));
      this.ssoConfigs.get(s.provider)?.patchValue(values);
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