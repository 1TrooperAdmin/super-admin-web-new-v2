import { Component, OnInit, input, output, viewChild, inject } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { Realm } from '../realm/realm';
import { IdentitySetup } from '../identity-setup/identity-setup';
import { ProductFamily } from '../../shared/utils/product-family.util';
import { CommonService } from '../../shared/services/common.service';

type SetupTab = 'realm' | 'identity';

@Component({
  selector: 'app-setup-configurations',
  imports: [AppCommonModule, Realm, IdentitySetup],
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

  submitEvent = output<{ realms: any[]; identity: any; accessTree: any[] | null }>();
  mode = input<'add' | 'view' | 'update'>('add');
  initialIdentity = input<any>(null);
  initialAccess = input<any[] | null>(null);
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
  }

  onRealmsChanged(realms: any[]) {
    this.realmsOut = realms;
  }

  setTab(tab: SetupTab) {
    this.activeTab = tab;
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
      if (this.mode() === 'view') {
      this.submitEvent.emit({
        realms: [],
        identity: this.initialIdentity(),
        accessTree: this.initialAccess(),
      });
    }
  if (this.hasSod && !(this.realmCmp()?.data()?.length)) {
    this.commonService.showError('Validation Failed', 'Please create at least one Realm before proceeding.');
    this.setTab('realm');
    return;
  }

  if (this.hasIdentity) {
    const identity = this.identityCmp();
    identity?.markSubmitted();
    const error = identity ? identity.getValidationError() : 'Open the Identity Setup tab and complete it.';
    if (error) {
      this.commonService.showError('Identity Setup', error);
      this.setTab('identity');
      return;
    }
    if (this.hasSod && !this.realmCmp()?.data()?.length) {
      this.commonService.showError(
        'Validation Failed',
        'Please create at least one Realm before proceeding.',
      );
      this.setTab('realm');
      return;
    }

    if (this.hasIdentity) {
      const identity = this.identityCmp();
      identity?.markSubmitted();
      if (!identity?.isValid()) {
        this.commonService.showError(
          'Validation Failed',
          'Please complete Identity setup before proceeding.',
        );
        this.setTab('identity');
        return;
      }
    }

    this.submitEvent.emit({
      realms: this.realmCmp()?.data() ?? [],
      identity: this.hasIdentity ? this.identityCmp()?.getPayload() : null,
      accessTree: this.hasIdentity ? (this.identityCmp()?.getAccessTree() ?? null) : null,
    });
  }
}
}