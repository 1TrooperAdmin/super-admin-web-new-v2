// modules/authentication/forgot-password/forgot-password.ts
import { Component, signal, inject } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { WebService } from '../../../shared/services/web.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [...AppCommonModule],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
})
export class ForgotPassword {
  private readonly webService = inject(WebService);

  username = '';
  submitting = signal(false);
  errorMsg = signal<string | null>(null);
  successMsg = signal<string | null>(null);

  onSubmit() {
    if (!this.username) {
      this.errorMsg.set('Please enter your username.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set(null);

    this.webService.post('user/forgot-password', { username: this.username }).subscribe({
      next: (res: any) => {
        this.submitting.set(false);
        this.successMsg.set(res?.message ?? 'If an account exists, a reset link has been sent.');
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMsg.set(err?.error?.message ?? 'Unable to process request.');
      },
    });
  }
}