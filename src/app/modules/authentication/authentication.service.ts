import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { WebService } from '../../shared/services/web.service';

interface SignInData {
  email: string;
  password: string;
}

interface AuthResponse {
  status: boolean;
  message: string;
  data?: any;
}

@Injectable({ providedIn: 'root' })
export class AuthenticationService {
  private readonly webService = inject(WebService);

  login(signInData: SignInData): Observable<AuthResponse> {
    return this.webService.post<AuthResponse>('auth/signin', signInData);
  }

  logout(): Observable<AuthResponse> {
    return this.webService.get<AuthResponse>('auth/signout');
  }

  refreshToken(): Observable<AuthResponse> {
    return this.webService.post<AuthResponse>('refreshToken', {});
  }
}
