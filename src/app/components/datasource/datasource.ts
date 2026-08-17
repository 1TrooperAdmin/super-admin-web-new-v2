import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';
import { FormControl } from '@angular/forms';
import { Subscription, debounceTime } from 'rxjs';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { StorageService } from '../../shared/services/storage.service';
import { CommonService } from '../../shared/services/common.service';
import { ConfirmationService } from 'primeng/api';
import { HttpLoaderService } from '../../shared/components/http-loader/http-loader.service';
import { DatasourceService } from './datasource.service';

@Component({
  selector: 'app-datasource',
  standalone: true,
  imports: [AppCommonModule],
  providers: [DialogService, ConfirmationService],
  templateUrl: './datasource.html',
  styleUrl: './datasource.scss'
})
export class Datasource implements OnInit, OnDestroy {
  private dsService = inject(DatasourceService);
  public dialogService = inject(DialogService);
  private storageService = inject(StorageService);
  private commonService = inject(CommonService);
  private confirmationService = inject(ConfirmationService);
  private loader = inject(HttpLoaderService);

  ref: DynamicDialogRef | null = null;
  private subscriptions: Subscription[] = [];

  realms: any[] = [];

  data: any;

  rowPerPage = [10, 20, 50];
  totCount = 0;
  first: number = 0;
  totalRecords: number = 0;
  loading: boolean = false;
  limit: number = 10;
  offset: number = 0;

  searchStr = new FormControl<string | null>(null);

  tableColumns: any = [
    { name: "#", key: "sno", width: '5%' },
    { name: "Customer", key: "customer", width: '25%' },
    { name: "Product", key: "product", width: '25%' },
    { name: "Realm", key: "realm", width: '25%' },
    { name: "Status", key: "status", width: '20%' },
  ];

  ngOnInit() {
    this.getList();
    this.searchStr.valueChanges.pipe(debounceTime(300)).subscribe(() => {
      this.getList();
    });
  }

  getList() {
    const reqData = {
      name: this.searchStr.value,
      limit: this.limit,
      offset: this.offset
    };

    // TODO(Open Item — new): DatasourceService has no methods yet and this
    // never assigns this.data/totalRecords, so the table always renders
    // empty. Do NOT guess the response shape here — confirm against the
    // real `datasource` list endpoint first (same rule as customer Open
    // Item #1), add the method to DatasourceService, then wire it up like
    // Products.getList().
    this.loading = true;
    // const getDataApi = this.dsService.getAll(reqData).subscribe({ ... });
    // this.subscriptions.push(getDataApi);
    this.loading = false;
  }

  resetSearch() {
    this.searchStr.setValue('');
  }

  ngOnDestroy() {
    this.ref?.close();

    this.subscriptions.forEach(subscription => {
      if (subscription) {
        subscription.unsubscribe();
      }
    });
  }

  pageChange(ev: any) {
    this.limit = ev.rows;
    this.offset = ev.first;
    this.getList();
  }

  statusChange(ev: any, id: string) {
    // TODO: same open item — no service method to persist status toggle yet.
  }
}