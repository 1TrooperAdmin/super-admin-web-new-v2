import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AppCommonModule } from '../../../shared/common.module';
import { AbstractControl, FormBuilder, FormGroup } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { CommonService } from '../../../shared/services/common.service';
import { CustomerService } from '../../customers/customers.service';
import { Subscription, debounceTime } from 'rxjs';
import { UserService } from '../../users/user.service';
import { ProductService } from '../../products/products.service';

@Component({
  selector: 'app-report-gen',
  standalone: true,
  imports: [AppCommonModule],
  templateUrl: './report-gen.html',
  styleUrl: './report-gen.scss',
})
export class ReportGen implements OnInit, OnDestroy {
  public ref = inject(DynamicDialogRef);
  public config = inject(DynamicDialogConfig);
  private fb = inject(FormBuilder);
  private commonService = inject(CommonService);
  private customerService = inject(CustomerService);
  private userService = inject(UserService);
  private productService = inject(ProductService);

  private subscriptions: Subscription[] = [];

  form!: FormGroup;
  key: string = '';
  formSubmitted: boolean = false;
  customers: any[] = [];
  users: any[] = [];
  products: any[] = [];

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  ngOnInit(): void {
    const dataPassed = this.config.data;
    if (dataPassed) {
      this.key = dataPassed.key;

      this.form = this.fb.group({
        customer: [],
        products: [[]],
        users: [[]],
        report_type: [''],
        key: [this.key],
      });

      if (this.key === 'customer-user') {
        this.getAllCustomers();

        this.form
          .get('customer')
          ?.valueChanges.pipe(debounceTime(300))
          .subscribe((value) => {
            if (value) {
              this.getAllUsers(value);
              this.getCustomerByID(value);
            } else {
              this.products = [];
              this.users = [];
            }
          });
      } else if (this.key === 'customer-product') {
        this.getAllCustomers();
        this.form
          .get('customer')
          ?.valueChanges.pipe(debounceTime(300))
          .subscribe((value) => {
            if (value) {
              this.getCustomerByID(value);
            } else {
              this.products = [];
            }
          });
      } else {
        this.getAllProducts();
      }
    }
  }

  submitForm(exportType: string) {
    this.formSubmitted = true;
    this.form.patchValue({ report_type: exportType });
    if (this.form.valid) {
      this.ref.close(this.form.value);
    } else {
      this.commonService.showError('Validation Failed', 'Please enter valid details!');
    }
  }

  cancel() {
    this.ref.close();
  }

  get productsControl() {
    return this.form.get('products');
  }

  allProductsSelected(): boolean {
    const selected = this.productsControl?.value ?? [];
    return this.products.length > 0 && selected.length === this.products.length;
  }

  someProductsSelected(): boolean {
    const selected = this.productsControl?.value ?? [];
    return selected.length > 0 && !this.allProductsSelected();
  }

  isProductSelected(product: any): boolean {
    const selected = this.productsControl?.value ?? [];
    return selected.includes(product._id);
  }

  onToggleAllProducts(checked: boolean) {
    this.productsControl?.setValue(checked ? this.products.map((p) => p._id) : []);
  }

  selectedProductsLabel(): string {
    const selected = this.productsControl?.value ?? [];
    if (selected.length === 0) return '';
    if (selected.length > 3) return `${selected.length} items selected`;
    return selected
      .map((id: string) => this.products.find((p) => p._id === id)?.name)
      .filter(Boolean)
      .join(', ');
  }

  // --- Users (customer-user form only) ---
  get usersControl() {
    return this.form.get('users');
  }

  allUsersSelected(): boolean {
    const selected = this.usersControl?.value ?? [];
    return this.users.length > 0 && selected.length === this.users.length;
  }

  someUsersSelected(): boolean {
    const selected = this.usersControl?.value ?? [];
    return selected.length > 0 && !this.allUsersSelected();
  }

  isUserSelected(user: any): boolean {
    const selected = this.usersControl?.value ?? [];
    return selected.includes(user._id);
  }

  onToggleAllUsers(checked: boolean) {
    this.usersControl?.setValue(checked ? this.users.map((u) => u._id) : []);
  }

  selectedUsersLabel(): string {
    const selected = this.usersControl?.value ?? [];
    if (selected.length === 0) return '';
    if (selected.length > 3) return `${selected.length} items selected`;
    return selected
      .map((id: string) => this.users.find((u) => u._id === id)?.username)
      .filter(Boolean)
      .join(', ');
  }

  getAllCustomers() {
    const getAllCustomerApi = this.customerService.getAll().subscribe({
     next: (resData) => {
      const { status, data, message } = resData;
      if (status) {
        if (status) {
  this.customers = data.customer;
}
      } else {
        this.commonService.showError('Customers', message);
      }
    },
      error: (err) => {
        this.commonService.showError(
          'Customers',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
    });

    this.subscriptions.push(getAllCustomerApi);
  }

  getCustomerByID(id: string) {
    const getCustomerByIDApi = this.customerService.getByID(id).subscribe({
      next: (resData) => {
        if (resData.status) {
          this.products = resData.data.customer.products;
        } else {
          this.commonService.showError('Products', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Products',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
    });

    this.subscriptions.push(getCustomerByIDApi);
  }

  getAllUsers(customer: string) {
    const getAllUserApi = this.userService.getAllUsersByCustomer({ customer }).subscribe({
      next: (resData) => {
        if (resData.status) {
          // NOTE: unconfirmed shape — see flag below
          this.users = resData.data.user;
        } else {
          this.commonService.showError('Users', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Users',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
    });

    this.subscriptions.push(getAllUserApi);
  }

  getAllProducts() {
    const getAllProductsApi = this.productService.getProductsForDD().subscribe({
      next: (resData) => {
        if (resData.status) {
          // NOTE: unconfirmed shape — see flag below
          this.products = resData.data.product;
        } else {
          this.commonService.showError('Products', resData.message);
        }
      },
      error: (err) => {
        this.commonService.showError(
          'Products',
          err.error.message ? err.error.message : 'Something went wrong, Please try again!',
        );
      },
    });

    this.subscriptions.push(getAllProductsApi);
  }

ngOnDestroy() {
  if (!this.ref?.close) { /* no-op, ref already gone */ }
  this.subscriptions.forEach((s) => s?.unsubscribe());
}

get customerControl() {
  return this.form.get('customer');
}

allCustomersSelected(): boolean {
  const selected = this.customerControl?.value ?? [];
  return this.customers.length > 0 && selected.length === this.customers.length;
}

someCustomersSelected(): boolean {
  const selected = this.customerControl?.value ?? [];
  return selected.length > 0 && !this.allCustomersSelected();
}

isCustomerSelected(customer: any): boolean {
  const selected = this.customerControl?.value ?? [];
  return selected.includes(customer._id);
}

onToggleAllCustomers(checked: boolean) {
  this.customerControl?.setValue(checked ? this.customers.map((c) => c._id) : []);
}

selectedCustomersLabel(): string {
  const selected = this.customerControl?.value ?? [];
  if (selected.length === 0) return '';
  if (selected.length > 3) return `${selected.length} items selected`;
  return selected
    .map((id: string) => this.customers.find((c) => c._id === id)?.name)
    .filter(Boolean)
    .join(', ');
}
}
