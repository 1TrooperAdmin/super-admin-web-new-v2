import { Injectable, inject } from '@angular/core';
import { WebService } from '../../../shared/services/web.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class EmailService {
  private webservice = inject(WebService);

  create(data: any): Observable<any> {
    return this.webservice.post('email/create', data);
  }

  update(data: any): Observable<any> {
    return this.webservice.put(`email/${data._id}`, data);
  }

  delete(data: any): Observable<any> {
    return this.webservice.delete(`email/delete/${data._id}`);
  }

  getAll(data: any): Observable<any> {
    return this.webservice.post('email/', data);
  }
}