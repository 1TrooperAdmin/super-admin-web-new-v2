import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { environment } from '../../../environements/environment.dev';

const BASE_URL = '/identity-roles';

@Injectable({ providedIn: 'root' })
export class IdentityRolesService {
  private http = inject(HttpClient);
  private readonly rootUrl = environment.baseUrl;

  create(payload: any) {
    return this.http.post<any>(`${this.rootUrl}${BASE_URL}/create`, payload);
  }

  update(payload: any) {
    return this.http.post<any>(`${this.rootUrl}${BASE_URL}/update`, payload);
  }

  getByClientId(clientId: string) {
  return this.http.post<any>(`${this.rootUrl}${BASE_URL}/get-by-client`, { clientId });
  }

}