import { Component, OnInit, inject } from '@angular/core';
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

  ngOnInit() {
    this.productService.getProductsForDD().subscribe({
      next: (resData: any) => {
        if (resData.status) {
          (resData.data.product ?? []).forEach((p: any) => this.productsById.set(p._id, p));
        }
      },
    });
  }

  get hasSqlguru(): boolean {
    return this.selectedFamilies.has('SQLGURU');
  }

  get hasSod(): boolean {
    // <-- ADD
    return this.selectedFamilies.has('SOD');
  }

  onActiveStepChange(value: number | undefined) {
    if (value === undefined) return;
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

  onCustomerNext(payload: { formValue: any; products: string[] }) {
    this.customerFormValue = payload.formValue;
    this.customerId = payload.formValue.customerID;
    this.customerName = payload.formValue.customerName;
    this.selectedFamilies = getProductFamilies(payload.products, this.productsById);

    const needsSetup = this.hasSod || this.hasIdentity; // Setup step only has Realm/Identity tabs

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

  onSetupNext(payload: { realms: any[]; identity: any; accessTree: any[] | null }) {
    this.realms = payload.realms;
    this.identityFormValue = payload.identity;
    this.accessTree = payload.accessTree; // <-- ADD
    this.activeStep = 3;
    this.activeForm = 'user';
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

  private buildCustomerReqData(
    formValue: any,
    sqlguruProperties: any = this.buildSqlguruCustomerProperties(),
  ) {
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
      identity_properties: this.buildIdentityProperties(this.identityFormValue),
      sqlguru_properties: sqlguruProperties,
      superUserId: this.storageService.getUser()?._id,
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
    identityRoleId: string | null, // <-- ADD
  ) {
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
      identity_properties: identityRoleId ? JSON.stringify({ roleId: identityRoleId }) : null, // <-- ADD
      superUserId: this.storageService.getUser()?._id,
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
        const orgUserRes: any = await firstValueFrom(
          this.userService.create(this.buildSqlguruOrgUserReqData(customerId)),
        );
        if (orgUserRes.status) {
          sqlguruOrgUserId = orgUserRes.data._id;

          const patchRes: any = await firstValueFrom(
            this.customerService.update({
              ...this.buildCustomerReqData(
                this.customerFormValue,
                this.buildSqlguruCustomerProperties(sqlguruOrgUserId),
              ),
              _id: customerId,
            } as any),
          );

          if (patchRes.status) {
            localStorage.setItem('CustomerDetails', JSON.stringify(patchRes.data));
          } else {
            this.commonService.showError(
              'SQLGuru',
              patchRes.message ??
                'Organization account created, but failed to link it to the customer record.',
            );
          }
        } else {
          this.commonService.showError(
            'SQLGuru',
            orgUserRes.message ?? 'Failed to create SQLGuru organization account.',
          );
        }
      }

      let identityRoleId: string | null = null;
      if (this.hasIdentity && this.accessTree) {
        const roleRes: any = await firstValueFrom(
          this.identityRolesService.create({
            name: `${this.customerName} - Identity Role`,
            description: `Auto-generated access role for ${this.customerName}`,
            clientId: customerId,
            access: this.accessTree,
            createdBy: this.storageService.getUser()?._id,
          }),
        );

        if (roleRes.status) {
          identityRoleId = roleRes.data._id;

          const patchRes: any = await firstValueFrom(
            this.customerService.update({
              ...this.buildCustomerReqData(this.customerFormValue),
              identity_properties: {
                ...(this.buildIdentityProperties(this.identityFormValue) ?? {}),
                roleId: identityRoleId,
              },
              _id: customerId,
            } as any),
          );

          if (patchRes.status) {
            localStorage.setItem('CustomerDetails', JSON.stringify(patchRes.data));
          } else {
            this.commonService.showError(
              'Identity',
              patchRes.message ??
                'Identity role created, but failed to link it to the customer record.',
            );
          }
        } else {
          this.commonService.showError(
            'Identity',
            roleRes.message ?? 'Failed to create identity role.',
          );
        }
      }

      const createdRealms: any[] = [];
      const failedRealms: string[] = [];
      const realmIdMap = new Map<string, string>();

      for (const realm of this.realms) {
        const realmRes: any = await firstValueFrom(
          this.realmService.create(this.buildRealmReqData(realm, customerId)),
        );
        if (realmRes.status) {
          createdRealms.push(realmRes.data);
          realmIdMap.set(realm._id, realmRes.data._id);
        } else {
          failedRealms.push(realm.name ?? 'Unnamed realm');
        }
      }

      if (failedRealms.length) {
        this.commonService.showError(
          'Realm',
          `Failed to create: ${failedRealms.join(', ')}. Affected users may be created without these realms.`,
        );
      }

      for (const user of this.pendingUsers) {
        const mappedRealmIds = (user.realm ?? [])
          .map((tempId: string) => realmIdMap.get(tempId))
          .filter(Boolean);

        await firstValueFrom(
          this.userService.create(
            this.buildUserReqData(
              user,
              customerId,
              mappedRealmIds,
              sqlguruOrgUserId,
              identityRoleId,
            ),
          ),
        );
      }
      this.commonService.showSuccess(
        'Customer',
        'Customer, configurations and users created successfully',
      );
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
}
