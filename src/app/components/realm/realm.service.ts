import { Injectable } from '@angular/core';
import { WebService } from '../../shared/services/web.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RealmService {
  constructor(private webservice: WebService) { }

  create(data: any): Observable<any> {
    return this.webservice.post('realm/create', data);
  }

  update(data: any): Observable<any> {
    return this.webservice.put(`realm/${data._id}`, data);
  }

  delete(data: any): Observable<any> {
    return this.webservice.delete(`realm/delete/${data._id}`);
  }

  getList(data: any): Observable<any> {
    return this.webservice.post('realm/', data);
  }

  getRealmsForDD(data: any): Observable<any> {
    return this.webservice.post('realm/all/dd', data);
  }

}
