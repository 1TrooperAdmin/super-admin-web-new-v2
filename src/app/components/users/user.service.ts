

import { Injectable, inject } from '@angular/core';
import { WebService } from '../../shared/services/web.service';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environements/environment';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private http = inject(HttpClient);
  private webservice = inject(WebService);

  readonly ROOT_URL = environment.baseUrl;

  create(data: any): Observable<any> {
    return this.webservice.post('user/create', data);
  }

  update(data: any): Observable<any> {
    return this.webservice.put(`user/${data._id}`, data);
  }

  delete(data: any): Observable<any> {
    return this.webservice.delete(`user/delete/${data._id}`);
  }

  getList(data: any): Observable<any> {
    return this.webservice.post('user/', data);
  }

  getAllUsersByCustomer(data: any): Observable<any> {
    return this.webservice.get(`user/all-user?customer=${data.customer}`);
  }

  generateReport(data: any): Observable<any> {
    return this.http.post(`${this.ROOT_URL}/user/generate-report`, data, {
      responseType: 'blob'
    });
  }

  updateUserStatus(id?: string, status?: boolean, endDate?: any): Observable<any> {
    const requestData: any = {};
    if (id) requestData._id = id;
    if (endDate) requestData.endDate = endDate;
    requestData.status = status;
    return this.webservice.post('user/updateStatus', requestData);
  }

  getOrganizationUsers(id: string): Observable<any> {
  return this.webservice.get(`user/organization-users/${id}`);
  }

    checkUserExists(data: { username?: string; email?: string; excludeId?: string }) {
    return this.webservice.post('user/check-userName', data);
  }
}