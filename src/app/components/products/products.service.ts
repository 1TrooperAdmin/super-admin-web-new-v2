import { Injectable, inject } from '@angular/core';
import { WebService } from '../../shared/services/web.service';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environements/environment.dev';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private http = inject(HttpClient);
  private webService = inject(WebService);

  private readonly ROOT_URL: string = environment.baseUrl;

  create(data: any): Observable<any> {
    return this.webService.post('product/create', data);
  }

  update(data: any): Observable<any> {
    return this.webService.put(`product/${data._id}`, data);
  }

  delete(data: any): Observable<any> {
    return this.webService.delete(`product/delete/${data._id}`);
  }

  getAll(data: any): Observable<any> {
    return this.webService.post('product/', data);
  }

  getProductsForDD(): Observable<any> {
    return this.webService.get('product/all/dd');
  }

  generateReport(data: any): Observable<any> {
    return this.http.post(`${this.ROOT_URL}/product/generate-report`, data, {
      responseType: 'blob'
    });
  }

  checkProductName(data: any): Observable<any> {
    return this.webService.post(`product/check-name`, data);
  }
}