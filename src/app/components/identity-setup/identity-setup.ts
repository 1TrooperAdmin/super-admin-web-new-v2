import { Component, input, inject, OnInit, OnDestroy } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ClientConfigurationService } from '../client-configuration/client-configuration.service';
import { CommonService } from '../../shared/services/common.service';
import { InputNumber } from 'primeng/inputnumber';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { ReactiveFormsModule } from '@angular/forms';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { SelectModule } from 'primeng/select';
import { FileUploadModule } from 'primeng/fileupload';
import { Accordion, AccordionPanel, AccordionHeader, AccordionContent } from 'primeng/accordion';
import { PRODUCT_TYPES } from './product.types';
import { identityRolesConfig } from '../../shared/defaults/identity-roles.config';
import { TreeTableComponent } from '../treetable/treetable.component';
@Component({
  selector: 'app-identity-setup',
  imports: [
    ReactiveFormsModule,
    CheckboxModule, InputTextModule, ButtonModule, RadioButtonModule, ToggleSwitchModule,
    SelectModule, FileUploadModule,
    Accordion, AccordionPanel, AccordionHeader, AccordionContent,
    InputNumber,TreeTableComponent
  ],
  templateUrl: './identity-setup.html',
  styleUrl: './identity-setup.scss',
})
export class IdentitySetup implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private clientService = inject(ClientConfigurationService);
  private commonService = inject(CommonService);
  private subscriptions: Subscription[] = [];

  embedded = input(false);

  formSubmitted = false;

  smtpVerified = false;
  smtpVerifying = false;
  smtpVerifyError: string | null = null;

  productTypes = PRODUCT_TYPES;
  toggleDisabled = false;

  MAX_LOGO_SIZE_KB = 500;
  logoPreviewUrl: string | null = null;
  logoPreviewError: string | null = null;

  rolesConfig = identityRolesConfig;
accessTree: any[] = identityRolesConfig.access;   

initialValue = input<any>(null);
accessSource = input<any[] | null>(null);   // saved role.access (flat array)
readonly = input(false);

private originalAccess: any[] = [];

get treeData() { return this.accessSource() ?? this.rolesConfig; }
get treeIsFlat() { return !!this.accessSource(); }   // TreeTable's viewMode = "tableData is a flat array"


  form: FormGroup;

  get smtpGroup(): FormGroup {
    return this.form.get('smtp') as FormGroup;
  }
  get scheduleGroup(): FormGroup {
    return this.form.get('schedule') as FormGroup;
  }
  get startDateFrequencyTypeControl(): FormControl {
    return this.scheduleGroup.get('startDate.frequencyType') as FormControl;
  }
  get endDateFrequencyTypeControl(): FormControl {
    return this.scheduleGroup.get('endDate.frequencyType') as FormControl;
  }

  tableColumns: any = [
  { name: "Access Page", key: "accessPage", width: '50%', field: 'accessPage', visible: true, sortable: true, filterable: true, customRowData: false },
  { name: "View", key: "view", width: '25%', field: 'view', visible: true, sortable: false, filterable: false, customRowData: true },
  { name: "Edit", key: "edit", width: '25%', field: 'edit', visible: true, sortable: false, filterable: false, customRowData: true },
];

  constructor() {
    this.form = this.fb.group({
      userLimit: [5, [Validators.required, Validators.min(1)]],
      supportMail: ['info@1trooper.com', [Validators.required, Validators.email]],
      serviceMail: ['', [Validators.email]],
      applicationType: [[], Validators.required],
      isSingleApp: [false],
      logo: [null],

      smtpSkipped: [false],

      smtp: this.fb.group({
        region: ['', Validators.required],
        accessKeyId: ['', Validators.required],
        secretAccessKey: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
      }),

      schedule: this.fb.group({
        startDate: this.fb.group({
          enabled: [false],
          frequencyType: ['daily'],
          everyNHours: [1],
          dailyTime: ['00:00'],
        }),
        endDate: this.fb.group({
          enabled: [false],
          frequencyType: ['daily'],
          everyNHours: [1],
          dailyTime: ['00:00'],
        }),
      }),
    });

    this.subscriptions.push(
      this.smtpGroup.valueChanges.subscribe(() => {
        if (this.smtpVerified) {
          this.smtpVerified = false;
          this.smtpVerifyError = null;
        }
      }),
    );
  }

ngOnInit(): void {
  this.originalAccess = this.accessSource() ?? this.rolesConfig.access;
  this.accessTree = this.originalAccess;

  const saved = this.initialValue();
  if (saved) this.patchFromSaved(saved);
  if (this.readonly()) this.form.disable();
}

private patchFromSaved(p: any) {
  const sched = (s: any) => ({
    enabled: !!s,
    frequencyType: s?.frequencyType ?? 'daily',
    everyNHours: s?.everyNHours ?? 1,
    dailyTime: s?.dailyTime ?? '00:00',
  });
  const frp = p.futureRoleProvisioning ?? {};

  this.form.patchValue({
    userLimit: p.userLimit,
    supportMail: p.supportMail,
    serviceMail: p.serviceMail ?? '',
    // p-select compares by reference, so map saved JSON back to the option objects
    applicationType: (p.applicationType ?? []).map(
      (a: any) => this.productTypes.find((t) => t.key === a.key) ?? a),
    isSingleApp: !!p.isSingleApp,
    schedule: { startDate: sched(frp.startDate), endDate: sched(frp.endDate) },
  });
  this.onAppTypeChange();

  if (p.smtp) {
    this.smtpGroup.patchValue(p.smtp);
    this.smtpVerified = true;            // set AFTER patch: the valueChanges handler resets it
  } else {
    this.toggleSmtpSkip(true);
  }
}

  onAccessTreeToggled(updatedTree: any) {
  this.accessTree = updatedTree;
}

getAccessTree(): any[] {
  const orig = new Map(this.originalAccess.map((r: any) => [r.key, r]));
  const superAdmin = this.originalAccess.filter((r: any) => r.name === 'Super Admin');
  const edited = this.accessTree
    .filter((r: any) => r.name !== 'Super Admin')
    .map((r: any) => {
      const features = orig.get(r.key)?.features;
      return features ? { ...r, features } : r;
    });
  return [...superAdmin, ...edited];
}

 onAppTypeChange(): void {
  const selected = this.form.get('applicationType')?.value || [];
  const singleApp = this.form.get('isSingleApp');

  if (selected.length > 1) {
    singleApp?.setValue(false);
    singleApp?.disable();
  } else {
    singleApp?.enable();
  }
}

  get startDateGroup(): FormGroup {
  return this.scheduleGroup.get('startDate') as FormGroup;
}
get endDateGroup(): FormGroup {
  return this.scheduleGroup.get('endDate') as FormGroup;
}

  onLogoSelected(event: any) {
    const file: File = event.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.logoPreviewError = 'Only image files are allowed.';
      this.form.get('logo')?.setValue(null);
      return;
    }

    const fileSizeKB = file.size / 1024;
    if (fileSizeKB > this.MAX_LOGO_SIZE_KB) {
      this.logoPreviewError = `Image must be less than ${this.MAX_LOGO_SIZE_KB}KB.`;
      this.form.get('logo')?.setValue(null);
      return;
    }

    this.logoPreviewError = null;
    this.form.get('logo')?.setValue(file);

    const reader = new FileReader();
    reader.onload = () => {
      this.logoPreviewUrl = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  toggleSmtpSkip(checked: boolean): void {
    this.form.get('smtpSkipped')?.setValue(checked);
    if (checked) {
      this.smtpGroup.disable();
      this.smtpVerified = false;
      this.smtpVerifyError = null;
    } else {
      this.smtpGroup.enable();
      this.smtpVerified = false;
    }
  }

  verifySmtpConfig(): void {
    if (!this.smtpGroup.valid) return;
    const { region, accessKeyId, secretAccessKey } = this.smtpGroup.getRawValue();
    this.smtpVerifying = true;
    this.smtpVerifyError = null;
    this.smtpVerified = false;
    this.subscriptions.push(
      this.clientService.verifySmtp({ region, accessKeyId, secretAccessKey }).subscribe({
        next: () => {
          this.smtpVerified = true;
          this.smtpVerifying = false;
          this.commonService.showSuccess('SMTP', 'Credentials verified successfully');
        },
        error: (err: any) => {
          this.smtpVerifying = false;
          this.smtpVerifyError = err?.error?.message || 'Verification failed. Check your credentials.';
          this.commonService.showError('SMTP', this.smtpVerifyError!);
        },
      }),
    );
  }

  isScheduleSectionValid(direction: 'startDate' | 'endDate'): boolean {
    const section = this.scheduleGroup.get(direction);
    if (!section?.get('enabled')?.value) return true;

    const frequencyType = section.get('frequencyType')?.value;
    if (frequencyType === 'hourly') {
      const n = section.get('everyNHours')?.value;
      return n >= 1 && n <= 23;
    }
    if (frequencyType === 'daily') {
      return !!section.get('dailyTime')?.value;
    }
    return false;
  }

  markSubmitted(): void {
    this.formSubmitted = true;
    this.markGroupTouched(this.form);
  }

  private markGroupTouched(group: FormGroup) {
    Object.values(group.controls).forEach((control) => {
      control.markAsTouched();
      control.markAsDirty();
      if (control instanceof FormGroup) this.markGroupTouched(control);
    });
  }

  getValidationError(): string | null {
    const f = this.form;
    if (f.get('userLimit')?.invalid) return 'Enter a valid user limit.';
    if (f.get('supportMail')?.invalid) return 'Enter a valid support mail.';
    if (f.get('serviceMail')?.invalid) return 'Enter a valid service mail.';
    if (f.get('applicationType')?.invalid) return 'Select at least one application type.';

    if (!f.get('smtpSkipped')?.value) {
      if (this.smtpGroup.invalid) return 'Fill in all SMTP fields, or turn on "Skip SMTP configuration".';
      if (!this.smtpVerified) return 'Click "Verify credentials" for SMTP, or turn on "Skip SMTP configuration".';
    }

    if (!this.isScheduleSectionValid('startDate')) return 'Complete the start date schedule.';
    if (!this.isScheduleSectionValid('endDate')) return 'Complete the end date schedule.';
    return null;
  }

  isValid(): boolean {
    return this.getValidationError() === null;
  }

  /** Everything JSON-safe — goes straight into customer.identity_properties (Mixed). */
getPayload(): any {
  const raw = this.form.getRawValue();
  return {
    userLimit: raw.userLimit,
    supportMail: raw.supportMail,
    serviceMail: raw.serviceMail,
    applicationType: raw.applicationType,
    isSingleApp: raw.isSingleApp,
    smtp: raw.smtpSkipped ? null : raw.smtp,
    futureRoleProvisioning: {
      startDate: raw.schedule.startDate.enabled ? raw.schedule.startDate : null,
      endDate: raw.schedule.endDate.enabled ? raw.schedule.endDate : null,
    },
  };
}
  /** The logo File can't travel through JSON/Mixed — caller handles it separately. */
  getLogoFile(): File | null {
    return this.form.get('logo')?.value ?? null;
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((sub) => sub?.unsubscribe());
  }
}