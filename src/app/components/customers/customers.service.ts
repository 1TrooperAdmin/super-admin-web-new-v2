import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { WebService } from '../../shared/services/web.service';
import { environment } from '../../../environements/environment.dev';

export interface ApiResponse<T = unknown> {
  status: boolean;
  message: string;
  data: T;
}

export interface Customer {
  _id: string;
  [key: string]: unknown;
}

export interface Product {
  _id: string;
  name: string;
  [key: string]: unknown;
}

export interface CustomerDetail extends Customer {
  products: Product[];
}

@Injectable({
  providedIn: 'root',
})
export class CustomerService {
  private webservice = inject(WebService);
  private http = inject(HttpClient);

  readonly ROOT_URL = environment.baseUrl;

  create(data: Partial<Customer>): Observable<ApiResponse<Customer>> {
    return this.webservice.post('customer/create', data);
  }

  update(data: Customer): Observable<ApiResponse<Customer>> {
    return this.webservice.put(`customer/${data._id}`, data);
  }

  delete(data: any): Observable<any> {
    return this.webservice.delete(`customer/delete/${data._id}`);
  }

  statusUpdate(data: Customer): Observable<ApiResponse<Customer>> {
    return this.webservice.put(`customer/status/${data._id}`, data);
  }

  getList(
    data: Record<string, unknown>,
  ): Observable<ApiResponse<{ total: number; customers: Customer[] }>> {
    return this.webservice.post('customer/', data);
  }

  getAll(): Observable<ApiResponse<any>> {
    return this.webservice.get('customer/all-customer');
  }

  getByID(customerID: string): Observable<ApiResponse<{ customer: CustomerDetail }>> {
    return this.webservice.get(`customer/${customerID}`);
  }

  checkCustomerID(data: Record<string, unknown>): Observable<ApiResponse<boolean>> {
    return this.webservice.post('customer/check-customer-id', data);
  }

  checkCustomerName(data: Record<string, unknown>): Observable<ApiResponse<boolean>> {
    return this.webservice.post('customer/check-customer', data);
  }

  getProducts(data: { customerID: string }): Observable<ApiResponse<{ customer: CustomerDetail }>> {
    return this.webservice.get(`customer/${data.customerID}`);
  }

  generateReport(data: Record<string, unknown>): Observable<Blob> {
    return this.http.post(`${this.ROOT_URL}/customer/generate-report`, data, {
      responseType: 'blob',
    });
  }

  getCountry(): Observable<ApiResponse<any[]>> {
    return this.webservice.get('country/all');
  }

  getCount(): Observable<
    ApiResponse<{
      customer: {
        totalCustomers: number;
        totalUsers: number;
        totalProducts: number;
        totalRealms: number;
        totalAccessRoles: number;
      };
    }>
  > {
    return this.webservice.get<
      ApiResponse<{
        customer: {
          totalCustomers: number;
          totalUsers: number;
          totalProducts: number;
          totalRealms: number;
          totalAccessRoles: number;
        };
      }>
    >('customer/total');
  }
}
