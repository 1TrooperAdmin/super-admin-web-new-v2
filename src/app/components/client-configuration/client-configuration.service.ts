import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { WebService } from '../../shared/services/web.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environements/environment.dev';
@Injectable({
  providedIn: 'root'
})
export class ClientConfigurationService {
  http = inject(HttpClient);
  readonly ROOT_URL;
    
  constructor(private webservice: WebService) {
     this.ROOT_URL = environment.baseUrl;
  }

  verifySmtp(data: any): Observable<any> {
    return this.webservice.post('customers/verifySmtp', data);
  }

}
