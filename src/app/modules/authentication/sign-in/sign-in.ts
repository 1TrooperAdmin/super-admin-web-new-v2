import { Component, inject, signal } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { FormBuilder, Validators } from '@angular/forms';
import { AuthenticationService } from '../authentication.service';
import { StorageService } from '../../../shared/services/storage.service';
import { Router } from '@angular/router';
import { CommonService } from '../../../shared/services/common.service';
import { HttpLoaderService } from '../../../shared/components/http-loader/http-loader.service';

@Component({
  selector: 'app-sign-in',
  imports: [AppCommonModule],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
})
export class SignIn {
  private readonly fb = inject(FormBuilder);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly storageService = inject(StorageService);
  private readonly router = inject(Router);
  private readonly commonService = inject(CommonService);
  private readonly loader = inject(HttpLoaderService);

  isSubmitting = signal(false);
  showPassword = signal(false);

  signInForm = this.fb.nonNullable.group({
    email: [
      '',
      [
        Validators.required,
        Validators.maxLength(100),
        Validators.pattern('^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,4}$'),
      ],
    ],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  get formAbstractControl() {
    return this.signInForm.controls;
  }

  signIn(): void {
    if (this.signInForm.invalid || this.isSubmitting()) return;

    const data = this.signInForm.getRawValue();

    this.isSubmitting.set(true);
    this.loader.show();

    this.authenticationService.login(data).subscribe({
      next: (resdata: any) => {
        if (resdata.status) {
          this.storageService.saveUser(resdata.data);

          this.commonService.showSuccess('Authentication', resdata.message);

          this.router.navigate(['dashboard']);
        } else {
          this.commonService.showWarn('Authentication', resdata.message);
        }
      },

      error: (err: any) => {
        this.isSubmitting.set(false);
        this.loader.hide();

        this.commonService.showError('Authentication', err?.error?.message ?? 'Error while login!');
      },

      complete: () => {
        this.isSubmitting.set(false);
        this.loader.hide();
      },
    });
  }
  togglePasswordVisibility() {
    this.showPassword.update((v) => !v);
  }
}
