// modules/authentication/set-password/set-password.ts
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppCommonModule } from '../../../shared/common.module';
import { WebService } from '../../../shared/services/web.service';

@Component({
  selector: 'app-set-password',
  standalone: true,
  imports: [...AppCommonModule],
  templateUrl: './set-password.html',
  styleUrl: './set-password.scss',
})
export class SetPassword {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly webService = inject(WebService);

  username = signal<string | null>(null);
  token = signal<string | null>(null);

  newPassword = '';
  confirmPassword = '';
  submitting = signal(false);
  errorMsg = signal<string | null>(null);
  successMsg = signal<string | null>(null);

  constructor() {
    const params = this.route.snapshot.queryParamMap;
    this.username.set(params.get('username'));
    this.token.set(params.get('token'));

    if (!this.username() || !this.token()) {
      this.router.navigate(['/sign-in']);
    }
  }

  onSubmit() {
    if (!this.newPassword || !this.confirmPassword) {
      this.errorMsg.set('Please fill in both fields.');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.errorMsg.set('Passwords do not match.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set(null);

    const payload = {
      username: this.username(),
      token: this.token(),
      new_password: this.newPassword,
      confirm_password: this.confirmPassword,
    };

    this.webService.post('user/set-password', payload).subscribe({
      next: (res: any) => {
        this.submitting.set(false);
        this.successMsg.set(res?.message ?? 'Password set successfully.');
        setTimeout(() => this.router.navigate(['/sign-in']), 1500);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Unable to set password.');
      },
    });
  }
}