// password-token-form.ts
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppCommonModule } from '../../../shared/common.module';
import { WebService } from '../../../shared/services/web.service';
import { CommonService } from '../../../shared/services/common.service';

@Component({
  selector: 'app-password-token-form',
  standalone: true,
  imports: [...AppCommonModule],
  templateUrl: './password-token-form.html',
  styleUrl: './password-token-form.scss',
})
export class PasswordTokenForm {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly webService = inject(WebService);
  private readonly commonService = inject(CommonService);

  username = signal<string | null>(null);
  token = signal<string | null>(null);

  private autoRedirect = false;


    showOldPassword = signal(false);
    showNewPassword = signal(false);
    showConfirmPassword = signal(false);


  title = signal('Set your password');
  requireOldPassword = signal(false);
  private endpoint = 'user/set-password';
  private successRedirect = '/sign-in';

  oldPassword = '';
  newPassword = '';
  confirmPassword = '';
  submitting = signal(false);
  errorMsg = signal<string | null>(null);
  successMsg = signal<string | null>(null);

  constructor() {
    const data = this.route.snapshot.data;
    this.title.set(data['title'] ?? this.title());
    this.endpoint = data['endpoint'] ?? this.endpoint;
    this.successRedirect = data['successRedirect'] ?? this.successRedirect;
    this.requireOldPassword.set(!!data['requireOldPassword']);
     this.autoRedirect = !!data['autoRedirect'];

    const params = this.route.snapshot.queryParamMap;
    this.username.set(params.get('username'));
    this.token.set(params.get('token'));

    if (!this.username() || !this.token()) {
      this.router.navigate(['/sign-in']);
    }
  }

  onSubmit() {
    if (this.requireOldPassword() && !this.oldPassword) {
      this.setError('Please enter your old password.');
      return;
    }

    if (!this.newPassword || !this.confirmPassword) {
      this.setError('Please fill in both password fields.');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.setError('New password and confirm password do not match.');
      return;
    }

    if (this.requireOldPassword() && this.oldPassword === this.newPassword) {
      this.setError('New password must be different from old password.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set(null);

    const payload: Record<string, unknown> = {
      username: this.username(),
      token: this.token(),
      new_password: this.newPassword,
      confirm_password: this.confirmPassword,
    };

    if (this.requireOldPassword()) {
      payload['old_password'] = this.oldPassword;
    }

    this.webService.post(this.endpoint, payload).subscribe({
 next: (res: any) => {
  this.submitting.set(false);
  this.successMsg.set(res?.message ?? 'Password updated successfully.');
  this.commonService.showSuccess('Password', res?.message ?? 'Password updated successfully.');

  if (this.autoRedirect) {
    setTimeout(() => this.router.navigate([this.successRedirect]), 1500);
  }
},
      error: (err) => {
        this.submitting.set(false);
        const message = err?.error?.message ?? 'Unable to update password.';
        this.setError(message);
      },
    });
  }

  toggleOldPassword() {
  this.showOldPassword.update((v) => !v);
}

toggleNewPassword() {
  this.showNewPassword.update((v) => !v);
}

toggleConfirmPassword() {
  this.showConfirmPassword.update((v) => !v);
}

  private setError(message: string) {
    this.errorMsg.set(message);
    this.commonService.showError('Password', message);
  }
}