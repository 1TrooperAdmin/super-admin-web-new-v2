import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environements/environment.dev';

const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json' })
};

@Injectable({ providedIn: 'root' })
export class WebService {
  private readonly http = inject(HttpClient);
  private readonly rootUrl = environment.baseUrl;

  get<T>(uri: string) {
    return this.http.get<T>(`${this.rootUrl}/${uri}`, httpOptions);
  }

  post<T>(uri: string, payload: object) {
    return this.http.post<T>(`${this.rootUrl}/${uri}`, payload, httpOptions);
  }

  patch<T>(uri: string, payload: object) {
    return this.http.patch<T>(`${this.rootUrl}/${uri}`, payload, httpOptions);
  }

  put<T>(uri: string, payload: object) {
    return this.http.put<T>(`${this.rootUrl}/${uri}`, payload, httpOptions);
  }

  delete(uri: string) {
    return this.http.put(`${this.rootUrl}/${uri}`, {});
  }
}