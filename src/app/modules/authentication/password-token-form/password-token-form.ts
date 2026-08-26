import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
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
export class PasswordTokenForm implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly webService = inject(WebService);
  private readonly commonService = inject(CommonService);

  // Resolved from the short code after verify-token succeeds — not read from the URL directly
  username = signal<string | null>(null);
  private code: string | null = null;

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

  // --- Token pre-validation state ---
  checkingToken = signal(true);
  tokenValid = signal(false);

  // --- Redirect countdown state ---
  private readonly REDIRECT_SECONDS = 5;
  countdown = signal(this.REDIRECT_SECONDS);
  willRedirect = signal(false);
  progressPercent = computed(
    () => ((this.REDIRECT_SECONDS - this.countdown()) / this.REDIRECT_SECONDS) * 100,
  );
  private countdownHandle: ReturnType<typeof setInterval> | null = null;
  private pendingRedirectUrl: string | null = null;

  constructor() {
    const data = this.route.snapshot.data;
    this.title.set(data['title'] ?? this.title());
    this.endpoint = data['endpoint'] ?? this.endpoint;
    this.successRedirect = data['successRedirect'] ?? this.successRedirect;
    this.requireOldPassword.set(!!data['requireOldPassword']);
    this.autoRedirect = !!data['autoRedirect'];

    this.code = this.route.snapshot.paramMap.get('code');

    if (!this.code) {
      this.router.navigate(['/sign-in']);
      return;
    }

    this.verifyToken();
  }

  private verifyToken() {
    this.checkingToken.set(true);

    this.webService.get(`user/verify-token?code=${encodeURIComponent(this.code!)}`).subscribe({
      next: (res: any) => {
        this.checkingToken.set(false);
        this.tokenValid.set(!!res?.valid);
        if (res?.valid) {
          this.username.set(res?.username ?? null);
        }
      },
      error: () => {
        this.checkingToken.set(false);
        this.tokenValid.set(false);
      },
    });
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
      code: this.code,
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

        this.pendingRedirectUrl = res?.redirectUrl ?? null;

        if (this.pendingRedirectUrl || this.autoRedirect) {
          this.willRedirect.set(true);
          this.startRedirectCountdown();
        }
      },
      error: (err) => {
        this.submitting.set(false);
        const message = err?.error?.message ?? 'Unable to update password.';
        this.setError(message);
      },
    });
  }

  private startRedirectCountdown() {
    this.countdown.set(this.REDIRECT_SECONDS);
    this.clearCountdown();

    this.countdownHandle = setInterval(() => {
      const remaining = this.countdown() - 1;

      if (remaining <= 0) {
        this.countdown.set(0);
        this.clearCountdown();
        this.doRedirect();
        return;
      }

      this.countdown.set(remaining);
    }, 1000);
  }

  private doRedirect() {
    if (this.pendingRedirectUrl) {
      window.location.href = this.pendingRedirectUrl;
      return;
    }

    if (this.autoRedirect) {
      this.router.navigate([this.successRedirect]);
    }
  }

  private clearCountdown() {
    if (this.countdownHandle) {
      clearInterval(this.countdownHandle);
      this.countdownHandle = null;
    }
  }

  ngOnDestroy(): void {
    this.clearCountdown();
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