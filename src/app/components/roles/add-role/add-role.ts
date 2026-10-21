import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { Subject, of, switchMap, map, catchError, finalize } from 'rxjs';
import { AppCommonModule } from '../../../shared/common.module';
import { CommonService } from '../../../shared/services/common.service';
import { RolesService } from '../role-service';

export const ROLE_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]*$/;

/** One request for child-role options; `keep` = selected ids to keep if they're still available. */
interface ChildRoleRequest {
  productIds: string[];
  keep: string[];
}

@Component({
  selector: 'app-add-role',
  imports: [AppCommonModule],
  templateUrl: './add-role.html',
  styleUrl: './add-role.scss',
})
export class AddRole implements OnInit {
  private fb = inject(FormBuilder);
  private commonService = inject(CommonService);
  private roleService = inject(RolesService);
  private destroyRef = inject(DestroyRef);

  ref = inject(DynamicDialogRef);
  config = inject(DynamicDialogConfig);

  form: FormGroup;
  mode: 'Add' | 'Update' | 'View' = 'Add';
  formSubmitted = false;

  products: any[] = [];
  childRoleOptions: any[] = [];
  loadingChildRoles = false;

  /** Latest-wins stream: a newer request cancels an older one still in flight. */
  private childRoleRequests = new Subject<ChildRoleRequest>();

  get formAbsCtrl(): { [key: string]: AbstractControl } {
    return this.form.controls;
  }

  private get childCtrl(): AbstractControl {
    return this.form.get('childRoleIds')!;
  }

  private get selectedProductIds(): string[] {
    return this.form.get('products')?.value ?? [];
  }

  private get roleId(): string | undefined {
    return this.form.getRawValue()._id || undefined;
  }

  constructor() {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      code: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(ROLE_CODE_PATTERN)]],
      products: [[] as string[], [Validators.required]],

      // Parent menu grouping
      isParent: [false],
      parentName: [''],
      childRoleIds: [[] as string[]],

      _id: [''],
      mode: [''],
    });
  }

  ngOnInit(): void {
    const data = this.config.data ?? {};
    this.mode = data.mode ?? 'Add';
    this.products = data.productOptions ?? [];

    this.form.patchValue(
      {
        name: data.name ?? '',
        code: data.code ?? '',
        products: (data.products ?? []).map((p: any) => p?._id ?? p),
        isParent: !!data.isParent,
        parentName: data.parentName ?? '',
        childRoleIds: (data.childRoleIds ?? []).map((r: any) => String(r?._id ?? r)),
        _id: data._id ?? '',
        mode: this.mode,
      },
      { emitEvent: false },
    );

    // Set validators without clearing the values just loaded
    this.updateGroupingValidators(!!data.isParent, false);

    this.listenForChildRoleRequests();

    if (this.mode === 'View') {
      this.form.disable({ emitEvent: false });
    } else {
      if (this.mode === 'Update') this.formAbsCtrl['code'].disable({ emitEvent: false });
      this.listenForFormChanges();
    }

    // Existing parent (Edit or View): load the options so the selected children show by name
    if (this.formAbsCtrl['isParent'].value) {
      this.requestChildRoles(this.childCtrl.value ?? []);
    }

    this.syncChildControlState();
  }

  /* ---------- child role options ---------- */

  private listenForChildRoleRequests(): void {
    this.childRoleRequests
      .pipe(
        switchMap(({ productIds, keep }) => {
          if (!productIds.length) {
            return of({ options: [] as any[], keep });
          }
          this.loadingChildRoles = true;
          return this.roleService.getChildRoles(productIds, this.roleId).pipe(
            map((res: any) => ({ options: (res?.status ? res.data : []) ?? [], keep })),
            catchError(() => {
              this.commonService.showError('Error', 'Unable to load child roles.');
              return of({ options: [] as any[], keep });
            }),
            finalize(() => (this.loadingChildRoles = false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ options, keep }) => {
        this.childRoleOptions = options;

        // Keep only selections that are still available for the chosen products
        const available = new Set(options.map((r: any) => String(r._id)));
        this.childCtrl.setValue(
          keep.filter((id) => available.has(String(id))),
          { emitEvent: false },
        );
        this.syncChildControlState();
      });
  }

  private requestChildRoles(keep: string[]): void {
    this.childRoleRequests.next({ productIds: this.selectedProductIds, keep });
  }

  /** Child Roles is usable only when products are selected (and never in View mode). */
  private syncChildControlState(): void {
    const disable = this.mode === 'View' || !this.selectedProductIds.length;
    if (disable) {
      this.childCtrl.disable({ emitEvent: false });
    } else {
      this.childCtrl.enable({ emitEvent: false });
    }
  }

  /* ---------- form reactions (Add / Update only) ---------- */

  private listenForFormChanges(): void {
    this.formAbsCtrl['products'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.syncChildControlState();
        if (this.formAbsCtrl['isParent'].value) {
          this.requestChildRoles(this.childCtrl.value ?? []);
        }
      });

    this.formAbsCtrl['isParent'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isParent: boolean) => {
        this.updateGroupingValidators(isParent, true);
        if (isParent) {
          this.requestChildRoles([]);
        } else {
          this.childRoleOptions = [];
        }
      });
  }

  private updateGroupingValidators(isParent: boolean, resetWhenOff: boolean): void {
    const parentName = this.form.get('parentName')!;

    if (isParent) {
      parentName.setValidators([Validators.required, Validators.maxLength(100)]);
      this.childCtrl.setValidators([Validators.required]);
    } else {
      parentName.clearValidators();
      this.childCtrl.clearValidators();
      if (resetWhenOff) {
        parentName.reset('', { emitEvent: false });
        this.childCtrl.reset([], { emitEvent: false });
      }
    }

    parentName.updateValueAndValidity({ emitEvent: false });
    this.childCtrl.updateValueAndValidity({ emitEvent: false });
  }

  /* ---------- submit ---------- */

  submitForm(): void {
    this.formSubmitted = true;

    // A disabled Child Roles control skips validation, so check it here as well
    const raw = this.form.getRawValue();
    const missingChildren = raw.isParent && !(raw.childRoleIds ?? []).length;

    if (this.form.invalid || missingChildren) {
      this.form.markAllAsTouched();
      this.commonService.showError('Validation Failed', 'Please enter valid details!');
      return;
    }

    this.ref.close(raw);
  }

  cancel(): void {
    this.ref.close();
  }

  /* ---------- products dropdown helpers ---------- */

  allProductsSelected(): boolean {
    const selected = this.selectedProductIds;
    return this.products.length > 0 && this.products.every((p) => selected.includes(p._id));
  }

  someProductsSelected(): boolean {
    return this.selectedProductIds.length > 0 && !this.allProductsSelected();
  }

  onToggleAllProducts(checked: boolean): void {
    this.formAbsCtrl['products'].setValue(checked ? this.products.map((p) => p._id) : []);
    this.formAbsCtrl['products'].markAsTouched();
  }

  isProductSelected(product: any): boolean {
    return this.selectedProductIds.includes(product._id);
  }

  selectedProductsLabel(): string {
    const selected = this.selectedProductIds;
    if (!selected.length) return '';
    if (this.products.length > 0 && selected.length === this.products.length) return 'All Products';
    if (selected.length === 1) {
      return this.products.find((p) => p._id === selected[0])?.name || '1 Product selected';
    }
    return `${selected.length} Products selected`;
  }
}