import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { StorageService } from '../shared/services/storage.service';
import { inject } from '@angular/core';

const PUBLIC_AUTH_ENDPOINTS = [
  'user/set-password',
  'user/reset-password',
  'user/change-password',
  'user/forgot-password',
  'user/password-expired',
];

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const storageService = inject(StorageService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const isPublicAuthCall = PUBLIC_AUTH_ENDPOINTS.some((path) => req.url.includes(path));

      if ([401, 403].includes(error.status) && !isPublicAuthCall) {
        storageService.clean();
        window.location.reload();
      }

      return throwError(() => error);
    })
  );
};