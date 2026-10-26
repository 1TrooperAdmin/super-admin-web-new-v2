import { Component, OnInit, input, output, viewChild, inject } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { Realm } from '../realm/realm';
import { IdentitySetup } from '../identity-setup/identity-setup';
import { ProductFamily } from '../../shared/utils/product-family.util';
import { CommonService } from '../../shared/services/common.service';
import { SodAccess, SodProductAccess } from '../sod-access/sod-access';
import { SqlguruSetup } from '../sqlguru-setup/sqlguru-setup';

type SetupTab = 'realm' | 'identity' | 'sodAccess' | 'sqlguru';
@Component({
  selector: 'app-setup-configurations',
  imports: [AppCommonModule, Realm, IdentitySetup, SqlguruSetup, SodAccess],
  templateUrl: './setup-configurations.html',
  styleUrl: './setup-configurations.scss',
})
export class SetupConfigurations implements OnInit {
  private commonService = inject(CommonService);

  families = input.required<Set<ProductFamily>>();
  preEvent = output<void>();
  activeTab: SetupTab = 'realm';

  customerId = input.required<string>();
  customerName = input.required<string>();

  initialRealms = input<any[]>([]);
  availableProducts = input<any[]>([]);
  realmsOut: any[] = [];

  realmCmp = viewChild<Realm>('realmCmp');
  identityCmp = viewChild<IdentitySetup>('identityCmp');

  submitEvent = output<{
    realms: any[]; identity: any; accessTree: any[] | null; sqlguruMenu: any[] | null;
    sodAccess: SodProductAccess[];
  }>();
  mode = input<'add' | 'view' | 'update'>('add');
  initialIdentity = input<any>(null);
  initialAccess = input<any[] | null>(null);



  sqlguruEnabled = input(false);
  initialSqlguruMenu = input<any[] | null>(null);
  sqlguruCmp = viewChild<SqlguruSetup>('sqlguruCmp');

  get hasSqlguru() {
    return this.sqlguruEnabled();
  }


  initialSodAccess = input<SodProductAccess[]>([]);
  sodAccessCmp = viewChild<SodAccess>('sodAccessCmp');
  private visitedTabs = new Set<SetupTab>();

  private readonly tabTitles: Record<SetupTab, string> = {
    realm: 'SOD Setup',
    sodAccess: 'SOD Access',
    identity: 'Identity Setup',
    sqlguru: 'SQL Guru Setup'
  };

  get tabOrder(): SetupTab[] {
    return [
      ...(this.hasSod ? (['realm', 'sodAccess'] as SetupTab[]) : []),
      ...(this.hasIdentity ? (['identity'] as SetupTab[]) : []),
    ];
  }

  get hasSod() {
    return this.families().has('SOD');
  }
  get hasIdentity() {
    return this.families().has('IDENTITY');
  }

  ngOnInit() {
    document.querySelector('.add-screen')?.scrollIntoView({ block: 'start' });
    if (this.hasSod) this.activeTab = 'realm';
    else if (this.hasIdentity) this.activeTab = 'identity';
    else if (this.hasSqlguru) this.activeTab = 'sqlguru';
    this.visitedTabs.add(this.activeTab);
  }

  onRealmsChanged(realms: any[]) {
    this.realmsOut = realms;
  }

  setTab(tab: SetupTab) {
    this.activeTab = tab;
    this.visitedTabs.add(tab);
  }

  back() {
    this.preEvent.emit();
  }

  //   continue() {
  //     if (this.hasSod && !(this.realmCmp()?.data()?.length)) {
  //       this.commonService.showError('Validation Failed', 'Please create at least one Realm before proceeding.');
  //       this.setTab('realm');
  //       return;
  //     }

  //     if (this.hasIdentity) {
  //       const identity = this.identityCmp();
  //       identity?.markSubmitted();
  //       if (identity?.form.invalid) {
  //         this.commonService.showError('Validation Failed', 'Please complete Identity setup before proceeding.');
  //         this.setTab('identity');
  //         return;
  //       }
  //     }

  //     this.submitEvent.emit({
  //       realms: this.realmCmp()?.data() ?? [],
  //       identity: this.hasIdentity ? this.identityCmp()?.form.getRawValue() : null,
  //     });
  //   }
  continue() {
    // View mode: no validation, just move on
    if (this.mode() === 'view') {
      this.submitEvent.emit({
        realms: [],
        identity: this.initialIdentity(),
        accessTree: this.initialAccess(),
        sodAccess: this.hasSod ? (this.sodAccessCmp()?.getAccess() ?? []) : [],
        sqlguruMenu: this.initialSqlguruMenu(),
      });
      return;
    }

    this.visitedTabs.add(this.activeTab);

    // 1. The tab you're on must be valid
    const currentError = this.validateTab(this.activeTab);
    if (currentError) {
      this.commonService.showError(this.tabTitles[this.activeTab], currentError);
      return;
    }

    // 2. Not on the last tab → go to the NEXT tab in order (never backwards)
    const order = this.tabOrder;
    const index = order.indexOf(this.activeTab);
    if (index < order.length - 1) {
      this.setTab(order[index + 1]);
      return;
    }

    // 3. Last tab: every tab must have been opened at least once
    const unvisited = order.find((t) => !this.visitedTabs.has(t));
    if (unvisited) {
      this.commonService.showError('Review required', `Please review ${this.tabTitles[unvisited]} before saving.`);
      this.setTab(unvisited);
      return;
    }

    // 4. …and be valid
    for (const tab of order) {
      const error = this.validateTab(tab);
      if (error) {
        this.commonService.showError(this.tabTitles[tab], error);
        this.setTab(tab);
        return;
      }
    }

    // 5. Save
    this.submitEvent.emit({
      realms: this.realmCmp()?.data() ?? [],
      identity: this.hasIdentity ? this.identityCmp()?.getPayload() : null,
      accessTree: this.hasIdentity ? (this.identityCmp()?.getAccessTree() ?? null) : null,
      sodAccess: this.hasSod ? (this.sodAccessCmp()?.getAccess() ?? []) : [],
      sqlguruMenu: this.hasSqlguru ? (this.sqlguruCmp()?.getMenuList() ?? null) : null,
    });
  }

  private validateTab(tab: SetupTab): string | null {
    switch (tab) {
      case 'realm':
        return this.realmCmp()?.data()?.length ? null : 'Please create at least one Realm before proceeding.';
      case 'sodAccess': {
        const cmp = this.sodAccessCmp();
        return cmp ? cmp.getValidationError() : 'Open the SOD Access tab and complete it.';
      }
      case 'identity': {
        const cmp = this.identityCmp();
        cmp?.markSubmitted();
        return cmp ? cmp.getValidationError() : 'Open the Identity Setup tab and complete it.';
      }
      case 'sqlguru': {
        const cmp = this.sqlguruCmp();
        return cmp ? cmp.getValidationError() : 'Open the SQL Guru Setup tab and complete it.';
      }
    }
  }

  get isLastTab(): boolean {
    const order = this.tabOrder;
    return order.indexOf(this.activeTab) === order.length - 1;
  }
}