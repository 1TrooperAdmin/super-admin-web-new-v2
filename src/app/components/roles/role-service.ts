import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WebService } from '../../shared/services/web.service';

@Injectable({
  providedIn: 'root',
})
export class RolesService {
  constructor(private webservice: WebService) { }

  /** Paged list. Body: { name?, product?, limit, offset } → data: { roles, total } */
  getList(data: any): Observable<any> {
    return this.webservice.post('access-role/', data);
  }

  create(data: any): Observable<any> {
    return this.webservice.post('access-role/create', data);
  }

  /** Role code is never changed by an update (the backend ignores it). */
  update(data: any): Observable<any> {
    return this.webservice.put(`access-role/${data._id}`, data);
  }

  /** Soft delete. */
  delete(data: any): Observable<any> {
    return this.webservice.delete(`access-role/delete/${data._id}`);
  }

  /** All active roles of one product, for dropdowns and the SOD Access tab. Body: { product } */
  getRolesForDD(data: any): Observable<any> {
    return this.webservice.post('access-role/all/dd', data);
  }

  getChildRoles(productIds: string[], roleId?: string): Observable<any> {
    return this.webservice.post('access-role/grouping/dd', {
      products: productIds,
      ...(roleId ? { roleId } : {})
    });
  }
}