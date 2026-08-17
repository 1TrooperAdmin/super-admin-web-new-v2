import { Component, OnInit, inject } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { MessageService } from 'primeng/api';
import { AddCustomer } from '../add-customer/add-customer';
import { Realm } from '../../realm/realm';
import { User } from '../../users/user';
import { Router } from '@angular/router';

@Component({
  selector: 'app-create-customer',
  imports: [AppCommonModule, AddCustomer, Realm, User],
  templateUrl: './create-customer.html',
  styleUrl: './create-customer.scss',
})
export class CreateCustomer implements OnInit {
  messageService = inject(MessageService);
  private router = inject(Router);

  steps = [{ label: 'Customer' }, { label: 'Realm' }, { label: 'User' }];

  activeStep = 1;
  activeForm: 'customer' | 'realm' | 'user' = 'customer';

  ngOnInit() {}

  onActiveStepChange(value: number | undefined) {
    if (value === undefined) return;
    this.activeStep = value;
    this.activeForm = value === 1 ? 'customer' : value === 2 ? 'realm' : 'user';
  }

  goToNext(ev: string) {
    if (ev === 'realm' && this.activeStep === 1) {
      this.activeStep = 2;
      this.activeForm = 'realm';
    } else if (ev === 'user' && this.activeStep === 2) {
      this.activeStep = 3;
      this.activeForm = 'user';
    } else if (ev === 'complete' && this.activeStep === 3) {
      this.router.navigate(['/customers']);
    }
  }

  onCancel(): void {
    this.router.navigate(['/customers']);
  }

  goToPre(ev: string) {
    if (ev === 'customer' && this.activeStep === 2) {
      this.activeStep = 1;
      this.activeForm = 'customer';
    } else if (ev === 'realm' && this.activeStep === 3) {
      this.activeStep = 2;
      this.activeForm = 'realm';
    }
  }
}
