import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppCommonModule } from '../../../shared/common.module';
import { MessageService } from 'primeng/api';
import { AddCustomer } from '../add-customer/add-customer';
import { SetupConfigurations } from '../../setup-configurations/setup-configurations';
import { User } from '../../users/user';
import { Router } from '@angular/router';
import { ProductService } from '../../products/products.service';
import {
  getProductFamilies,
  ProductFamily,
  classifyProductFamily,
} from '../../../shared/utils/product-family.util';
import { CustomerService } from '../../customers/customers.service';
import { RealmService } from '../../realm/realm.service';
import { UserService } from '../../users/user.service';
import { CommonService } from '../../../shared/services/common.service';
import { HttpLoaderService } from '../../../shared/components/http-loader/http-loader.service';
import { firstValueFrom } from 'rxjs';
import { StorageService } from '../../../shared/services/storage.service';
import { IdentityRolesService } from '../../identity-setup/identity-roles.service';
import { stableStringify } from '../../../shared/utils/stable-stringify';

interface CustomerNextPayload {
  formValue?: any;
  reqData?: any;
  products?: string[];
  customerId?: string;
  customerName?: string;
}

@Component({
  selector: 'app-create-customer',
  imports: [AppCommonModule, AddCustomer, SetupConfigurations, User],
  templateUrl: './create-customer.html',
  styleUrl: './create-customer.scss',
})
export class CreateCustomer implements OnInit {
  messageService = inject(MessageService);
  private router = inject(Router);
  private productService = inject(ProductService);
  private identityRolesService = inject(IdentityRolesService);

  customerFormValue: any = null;
  realms: any[] = [];
  identityFormValue: any = null;
  accessTree: any[] | null = null;
  pendingUsers: any[] = [];
  selectedFamilies = new Set<ProductFamily>();
  setupSkipped = false;
  private route = inject(ActivatedRoute);
  mode = signal<'add' | 'view' | 'update'>('add');
  ready = signal(false);
  existingCustomer: any = null;
  identityRole: any = null;
  sodAccess: any[] = [];
  selectedProducts: any[] = [];
  private savingSetup = false;
  private cdr = inject(ChangeDetectorRef);

  get isAdd() {
    return this.mode() === 'add';
  }
  get sqlguruOrgUserId(): string | null {
    return this.existingCustomer?.sqlguru_properties?.organization_user_id ?? null;
  }
  get identityRoleId(): string | null {
    return this.identityRole?._id ?? this.existingCustomer?.identity_properties?.roleId ?? null;
  }

  get hasIdentity(): boolean {
    return this.selectedFamilies.has('IDENTITY');
  }

  private customerService = inject(CustomerService);
  private realmService = inject(RealmService);
  private userService = inject(UserService);
  private commonService = inject(CommonService);
  private loader = inject(HttpLoaderService);
  private storageService = inject(StorageService);

  customerId = '';
  customerName = '';
  private productsById = new Map<string, { productCode: string }>();

  steps = [{ label: 'Customer' }, { label: 'Setup Configurations' }, { label: 'User' }];
  activeStep = 1;
  activeForm: 'customer' | 'setup' | 'user' = 'customer';
  customerReqData: any = null;

  async ngOnInit() {
    const p = this.route.snapshot.paramMap.get('id');
    this.mode.set(p === 'view' || p === 'update' ? p : 'add');

    if (this.isAdd) {
      this.ready.set(true);
      await this.loadProducts();
      return;
    }
    await this.loadProducts();
    await this.loadExisting();
  }

  private async loadProducts() {
    try {
      const res: any = await firstValueFrom(this.productService.getProductsForDD());
      if (res.status) (res.data.product ?? []).forEach((p: any) => this.productsById.set(p._id, p));
    } catch { }
  }

  private async loadExisting() {
    const id = localStorage.getItem('CustomerID');
    if (!id) {
      this.router.navigate(['/customers']);
      return;
    }

    this.loader.show();
    try {
      const res: any = await firstValueFrom(this.customerService.getByID(id));
      if (!res.status) {
        this.commonService.showError('Customer', res.message);
        this.router.navigate(['/customers']);
        return;
      }
      const c = res.data.customer;
      this.existingCustomer = c;

      localStorage.setItem('CustomerDetails', JSON.stringify(c));

      const ids = (c.products ?? []).map((p: any) => (typeof p === 'object' ? p._id : p));
      (c.products ?? []).forEach(
        (p: any) => typeof p === 'object' && this.productsById.set(p._id, p),
      );

      this.customerId = c.customer_id;
      this.customerName = c.name;
      this.customerFormValue = { products: ids };
      this.selectedFamilies = getProductFamilies(ids, this.productsById);
      this.selectedProducts = this.selectedProductObjects();

      this.identityFormValue = c.identity_properties ?? null;

      this.sodAccess = (c.sod_properties?.access ?? []).map((a: any) => ({
        ...a,
        product: String(a.product?._id ?? a.product),
      }));

      if (this.hasIdentity && c.identity_properties?.roleId) {
        const roleRes: any = await firstValueFrom(this.identityRolesService.getByClientId(c._id));
        this.identityRole = roleRes?.data ?? null;
        this.accessTree = this.identityRole?.access ?? null;
      }
      this.ready.set(true);
    } catch (err: any) {
      this.commonService.showError('Customer', err?.error?.message ?? 'Failed to load customer');
      this.router.navigate(['/customers']);
    } finally {
      this.loader.hide();
    }
  }
  get hasSqlguru(): boolean {
    return this.selectedFamilies.has('SQLGURU');
  }

  get hasSod(): boolean {
    return this.selectedFamilies.has('SOD');
  }

  onActiveStepChange(value: number | undefined) {
    if (value === undefined) return;
    if (value === 2 && this.setupSkipped) return;
    this.activeStep = value;
    this.activeForm = value === 1 ? 'customer' : value === 2 ? 'setup' : 'user';
  }
  goToCustomerStep() {
    this.activeStep = 1;
    this.activeForm = 'customer';
  }
  goToSetupStep() {
    if (this.setupSkipped) {
      this.goToCustomerStep();
    } else {
      this.activeStep = 2;
      this.activeForm = 'setup';
    }
  }

  goToComplete() {
    this.router.navigate(['/customers']);
  }

  onCancel(): void {
    this.router.navigate(['/customers']);
  }

  onUsersSubmit(ev: any) {
    if (this.isAdd) {
      this.onFinalCreate(ev);
    } else {
      this.goToComplete();
    }
  }
  onCustomerNext(payload: CustomerNextPayload) {
    if (!payload || typeof payload !== 'object') return;

    const formValue = payload.formValue ?? this.customerFormValue ?? {};
    this.customerFormValue = { ...formValue, products: payload.products ?? formValue.products ?? [] };
    this.customerReqData = payload.reqData ?? this.customerReqData;
    this.customerId = payload.customerId ?? formValue.customerID ?? this.customerId;
    this.customerName = payload.customerName ?? formValue.customerName ?? this.customerName;
    this.selectedFamilies = getProductFamilies(this.customerFormValue.products, this.productsById);
    this.selectedProducts = this.selectedProductObjects();

    const needsSetup = this.hasSod || this.hasIdentity;

    if (!needsSetup) {
      this.setupSkipped = true;
      this.realms = [];
      this.identityFormValue = null;
      this.activeStep = 3;
      this.activeForm = 'user';
    } else {
      this.setupSkipped = false;
      this.activeStep = 2;
      this.activeForm = 'setup';
    }
  }

  selectedProductObjects(): any[] {
    return (this.customerFormValue?.products ?? [])
      .map((id: string) => this.productsById.get(id))
      .filter(Boolean)
      .filter((p: any) => classifyProductFamily(p.productCode) === 'SOD');
  }

  async onSetupNext(payload: { realms: any[]; identity: any; accessTree: any[] | null; sodAccess: any[] }) {
    if (this.savingSetup) return;
    this.savingSetup = true;

    try {
      this.realms = payload.realms;
      this.identityFormValue = payload.identity;
      this.accessTree = payload.accessTree;
      this.sodAccess = payload.sodAccess;

      if (this.mode() === 'update') {
        if (this.hasIdentity && this.identityChanged() && !(await this.persistIdentity())) return;
        if (this.hasSod && this.sodAccessChanged() && !(await this.persistSodAccess())) return;
      }

      this.goToStep(3);
    } finally {
      this.savingSetup = false;
    }
  }

  private async persistIdentity(): Promise<boolean> {
    const userId = this.storageService.getUser()?._id;
    this.loader.show();
    try {
      let roleId = this.identityRoleId;

      if (roleId) {
        const r: any = await firstValueFrom(
          this.identityRolesService.update({
            _id: roleId,
            access: this.accessTree,
            updatedBy: userId,
          }),
        );
        if (!r.status) {
          this.commonService.showError('Identity', r.message);
          return false;
        }
      } else if (this.accessTree) {
        const r: any = await firstValueFrom(
          this.identityRolesService.create({
            name: `${this.customerName} - Identity Role`,
            description: `Auto-generated access role for ${this.customerName}`,
            clientId: this.existingCustomer._id,
            access: this.accessTree,
            createdBy: userId,
          }),
        );
        if (!r.status) {
          this.commonService.showError('Identity', r.message);
          return false;
        }
        roleId = r.data._id;
      }

      const res: any = await firstValueFrom(
        this.customerService.update({
          ...this.buildCustomerBase(this.customerFormValue),
          identity_properties: {
            ...(this.buildIdentityProperties(this.identityFormValue) ?? {}),
            ...(roleId ? { roleId } : {}),
          },
          _id: this.existingCustomer._id,
        } as any),
      );
      if (!res.status) {
        this.commonService.showError('Identity', res.message);
        return false;
      }

      this.existingCustomer = res.data;
      this.identityRole = { ...(this.identityRole ?? {}), _id: roleId, access: this.accessTree };
      localStorage.setItem('CustomerDetails', JSON.stringify(res.data));
      this.commonService.showSuccess('Configuration', 'Configuration updated Successfully');
      return true;
    } catch (err: any) {
      this.commonService.showError(
        'Configuration',
        err?.error?.message ?? 'Failed to update Configurations',
      );
      return false;
    } finally {
      this.loader.hide();
    }
  }

  private buildRealmReqData(realm: any, customerId: string) {
    return {
      name: realm.name,
      start_date: realm.start_date,
      end_date: realm.end_date,
      customer: customerId,
      product: realm.product?._id ?? realm.product,
      superUserId: this.storageService.getUser()?._id,
    };
  }
  private buildSqlguruCustomerProperties(organizationUserId: string | null = null) {
    if (!this.hasSqlguru) return null;
    const customerName = this.customerFormValue?.customerName;
    const customerEmail = this.customerFormValue?.emailID;
    return {
      organization_name: customerName,
      username: customerEmail,
      email: customerEmail,
      is_active: true,
      organization_user_id: organizationUserId,
    };
  }

  private buildCustomerBase(formValue: any) {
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
      sso_properties: this.customerReqData?.sso_properties ?? { providers: [] },
      superUserId: this.storageService.getUser()?._id,
    };
  }

  private buildCustomerReqData(formValue: any) {
    return {
      ...this.buildCustomerBase(formValue),
      identity_properties: this.buildIdentityProperties(this.identityFormValue),
      sqlguru_properties: this.buildSqlguruCustomerProperties(),
      sod_access: this.hasSod ? this.sodAccess : [],
    };
  }

  private buildIdentityProperties(identityPayload: any) {
    if (!this.hasIdentity || !identityPayload) return null;
    return {
      ...identityPayload,
      adminUser: this.customerFormValue?.emailID ?? null,
    };
  }

  private buildSqlguruOrgUserReqData(customerId: string) {
    const customerName = this.customerFormValue?.customerName;
    const customerEmail = this.customerFormValue?.emailID;
    return {
      firstname: customerName,
      lastname: '',
      username: customerEmail,
      email: customerEmail,
      customer: customerId,
      realm: JSON.stringify([]),
      start_date: new Date(),
      sqlguru_properties: JSON.stringify({ userType: 'organization' }),
      superUserId: this.storageService.getUser()?._id,
    };
  }

  private buildUserReqData(
    user: any,
    customerId: string,
    realmIds: string[],
    sqlguruOrgUserId: string | null,
    identityRoleId: string | null,
    realmIdMap: Map<string, string>,
  ) {

    const sodAccess = (user.sodAccess ?? [])
      .map((a: any) => ({ ...a, realm: realmIdMap.get(a.realm) }))
      .filter((a: any) => !!a.realm);

    return {
      firstname: user.firstName,
      lastname: user.lastName,
      username: user.username,
      realm: JSON.stringify(realmIds),
      start_date: user.startDate,
      end_date: user.endDate,
      email: user.email,
      customer: customerId,
      permissions: user.permissions,
      sqlguru_properties: sqlguruOrgUserId
        ? JSON.stringify({ userType: 'organization-user', organizationId: sqlguruOrgUserId })
        : null,
      identity_properties: identityRoleId ? JSON.stringify({ roleId: identityRoleId }) : null,
      superUserId: this.storageService.getUser()?._id,
      sod_properties: this.hasSod ? JSON.stringify({ access: sodAccess }) : null,
    };
  }
  async onFinalCreate(pendingUsers: any[]) {
    this.pendingUsers = pendingUsers;
    this.loader.show();
    try {
      const customerRes: any = await firstValueFrom(
        this.customerService.create(this.buildCustomerReqData(this.customerFormValue)),
      );
      if (!customerRes.status) {
        this.commonService.showError('Customer', customerRes.message);
        return;
      }

      const customerId = customerRes.data._id;
      localStorage.setItem('CustomerID', customerId);
      localStorage.setItem('CustomerDetails', JSON.stringify(customerRes.data));

      let sqlguruOrgUserId: string | null = null;
      if (this.hasSqlguru) {
        const r: any = await firstValueFrom(
          this.userService.create(this.buildSqlguruOrgUserReqData(customerId)),
        );
        if (r.status) sqlguruOrgUserId = r.data._id;
        else
          this.commonService.showError(
            'SQLGuru',
            r.message ?? 'Failed to create SQLGuru organization account.',
          );
      }

      let identityRoleId: string | null = null;
      if (this.hasIdentity && this.accessTree) {
        const r: any = await firstValueFrom(
          this.identityRolesService.create({
            name: `${this.customerName} - Identity Role`,
            description: `Auto-generated access role for ${this.customerName}`,
            clientId: customerId,
            access: this.accessTree,
            createdBy: this.storageService.getUser()?._id,
          }),
        );
        if (r.status) identityRoleId = r.data._id;
        else
          this.commonService.showError('Identity', r.message ?? 'Failed to create identity role.');
      }

      const failedRealms: string[] = [];
      const realmIdMap = new Map<string, string>();
      for (const realm of this.realms) {
        const r: any = await firstValueFrom(
          this.realmService.create(this.buildRealmReqData(realm, customerId)),
        );
        if (r.status) realmIdMap.set(realm._id, r.data._id);
        else failedRealms.push(realm.name ?? 'Unnamed realm');
      }
      if (failedRealms.length) {
        this.commonService.showError(
          'Realm',
          `Failed to create: ${failedRealms.join(', ')}. Affected users may be created without these realms.`,
        );
      }

      if (sqlguruOrgUserId || identityRoleId) {
        const patchRes: any = await firstValueFrom(
          this.customerService.update({
            ...this.buildCustomerBase(this.customerFormValue),
            ...(sqlguruOrgUserId
              ? { sqlguru_properties: this.buildSqlguruCustomerProperties(sqlguruOrgUserId) }
              : {}),
            ...(identityRoleId
              ? {
                identity_properties: {
                  ...(this.buildIdentityProperties(this.identityFormValue) ?? {}),
                  roleId: identityRoleId,
                },
              }
              : {}),
            _id: customerId,
          } as any),
        );
        if (patchRes.status) localStorage.setItem('CustomerDetails', JSON.stringify(patchRes.data));
        else
          this.commonService.showError(
            'Customer',
            patchRes.message ?? 'Failed to link created records to the customer.',
          );
      }

      const failedUsers: string[] = [];
      for (const user of this.pendingUsers) {
        const mappedRealmIds = (user.realm ?? [])
          .map((t: string) => realmIdMap.get(t))
          .filter(Boolean);
        try {
          const r: any = await firstValueFrom(
            this.userService.create(
              this.buildUserReqData(
                user,
                customerId,
                mappedRealmIds,
                sqlguruOrgUserId,
                identityRoleId,
                realmIdMap,
              ),
            ),
          );
          if (!r.status) failedUsers.push(user.username);
        } catch {
          failedUsers.push(user.username);
        }
      }
      if (failedUsers.length) {
        this.commonService.showError('Users', `Failed to create: ${failedUsers.join(', ')}`);
      } else {
        this.commonService.showSuccess(
          'Customer',
          'Customer, configurations and users created successfully',
        );
      }
      this.router.navigate(['/customers']);
    } catch (err: any) {
      this.commonService.showError(
        'Customer',
        err?.error?.message ?? err?.message ?? 'Something went wrong while creating the customer',
      );
    } finally {
      this.loader.hide();
    }
  }

  private async persistSodAccess(): Promise<boolean> {
    this.loader.show();
    try {
      const res: any = await firstValueFrom(
        this.customerService.update({
          ...this.buildCustomerBase(this.customerFormValue),
          sod_access: this.sodAccess,
          _id: this.existingCustomer._id,
        } as any),
      );
      if (!res.status) {
        this.commonService.showError('SOD Access', res.message);
        return false;
      }
      this.existingCustomer = res.data;
      localStorage.setItem('CustomerDetails', JSON.stringify(res.data));
      return true;
    } catch (err: any) {
      this.commonService.showError('SOD Access', err?.error?.message ?? 'Failed to save SOD access');
      return false;
    } finally {
      this.loader.hide();
    }
  }

  private goToStep(step: 1 | 2 | 3) {
    this.activeStep = step;
    this.activeForm = step === 1 ? 'customer' : step === 2 ? 'setup' : 'user';
    this.cdr.markForCheck();
  }

  // SOD access in a comparable form: per product, roles sorted.
  private sodAccessKey(list: any[] | null | undefined): string {
    return stableStringify(
      (list ?? [])
        .map((a: any) => ({
          product: String(a.product?._id ?? a.product),
          roles: [...(a.roles ?? [])].map(String).sort(),
        }))
        .sort((a, b) => a.product.localeCompare(b.product)),
    );
  }

  private sodAccessChanged(): boolean {
    return this.sodAccessKey(this.sodAccess) !== this.sodAccessKey(this.existingCustomer?.sod_properties?.access);
  }

  // Identity: compare only the fields the Identity form produces, plus the access tree.
  private identityChanged(): boolean {
    const current = this.identityFormValue ?? {};
    const saved = this.existingCustomer?.identity_properties ?? {};

    // Saved props also hold adminUser, roleId, … that the form doesn't send → compare same keys only
    const savedSameKeys = Object.keys(current).reduce((out: any, key) => {
      out[key] = saved[key];
      return out;
    }, {});

    const propsChanged = stableStringify(current) !== stableStringify(savedSameKeys);
    const treeChanged = stableStringify(this.accessTree ?? null) !== stableStringify(this.identityRole?.access ?? null);

    return propsChanged || treeChanged;
  }
}
