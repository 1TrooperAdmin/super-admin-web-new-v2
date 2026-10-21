import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ButtonModule } from 'primeng/button';
import { Subscription, catchError, forkJoin, map, of } from 'rxjs';
import { RolesService } from '../../roles/role-service';
import { SodProductAccess } from '../../sod-access/sod-access';
import { SelectModule } from 'primeng/select';

export interface UserRoleAccess {
  code: string;
  view: boolean;
  edit: boolean;
}

/** Saved on the user: one entry per selected realm. Only roles with view = true are kept. */
export interface UserRealmAccess {
  realm: string;
  product: string;
  productCode: string;
  roles: UserRoleAccess[];
}

interface RoleRow {
  code: string;
  name: string;
  view: boolean;
  edit: boolean;
}

/** A parent group (label set) or the ungrouped roles (label null). */
interface RoleSection {
  key: string;
  label: string | null;
  rows: RoleRow[];
}

type AccessField = 'view' | 'edit';

@Component({
  selector: 'app-user-roles',
  imports: [FormsModule, ToggleSwitchModule, SelectButtonModule, ButtonModule, SelectModule],
  templateUrl: './user-roles.html',
})
export class UserRoles {
  private rolesService = inject(RolesService);

  /** The realms selected in the form (objects with _id, name, product). */
  realms = input<any[]>([]);
  /** The customer's SOD products, for names and product codes. */
  products = input<any[]>([]);
  /** customer.sod_properties.access: the roles this customer may give. */
  customerAccess = input<SodProductAccess[]>([]);
  /** The user's saved access (Edit / View). */
  value = input<UserRealmAccess[]>([]);
  readonly = input(false);

  /** Tabs are keyed by realm _id. */
  activeId = signal<string | null>(null);
  loading = signal(false);
  submitted = false;

  sections: Record<string, RoleSection[]> = {};
  /** Keyed by product _id. */
  loadFailed: Record<string, boolean> = {};

  private rolesByProduct = new Map<string, any[]>();
  private builtFor = '';
  private loadSub?: Subscription;

  constructor() {
    effect(() => {
      const realms = this.realms();
      const customerAccess = this.customerAccess();
      const key =
        realms.map((r) => String(r._id)).join('|') +
        '#' +
        customerAccess.map((a) => `${a.product}:${(a.roles ?? []).join(',')}`).join('|');
      if (key === this.builtFor) return;
      this.builtFor = key;
      untracked(() => this.refresh());
    });

    inject(DestroyRef).onDestroy(() => this.loadSub?.unsubscribe());
  }

  /* ---------- Helpers ---------- */

  productIdOf(realm: any): string {
    return String(realm?.product?._id ?? realm?.product ?? '');
  }

  productOf(realm: any): any {
    const id = this.productIdOf(realm);
    return (
      this.products().find((p) => String(p._id) === id) ??
      (typeof realm?.product === 'object' ? realm.product : { _id: id })
    );
  }

  private customerEntry(realm: any): SodProductAccess | undefined {
    const id = this.productIdOf(realm);
    const code = this.productOf(realm)?.productCode;
    return this.customerAccess().find(
      (a) => String(a.product) === id || (!!code && a.productCode === code),
    );
  }

  /* ---------- Loading (roles cached per product) ---------- */

  private refresh(): void {
    const missing = [...new Set(this.realms().map((r) => this.productIdOf(r)))].filter(
      (id) => id && !this.rolesByProduct.has(id),
    );

    this.loadSub?.unsubscribe();
    if (!missing.length) {
      this.rebuild();
      return;
    }

    this.loading.set(true);
    this.loadSub = forkJoin(
      missing.map((id) =>
        this.rolesService.getRolesForDD({ product: id }).pipe(
          map((res: any) => ({ id, roles: res?.status ? (res.data ?? []) : [], failed: !res?.status })),
          catchError(() => of({ id, roles: [] as any[], failed: true })),
        ),
      ),
    ).subscribe((results) => {
      results.forEach(({ id, roles, failed }) => {
        if (failed) {
          this.loadFailed[id] = true;
        } else {
          delete this.loadFailed[id];
          this.rolesByProduct.set(id, roles);
        }
      });
      this.loading.set(false);
      this.rebuild();
    });
  }

  retry(): void {
    this.builtFor = '';
    this.refresh();
  }

  /** Builds one section list per realm, keeping switches already set in this dialog. */
  private rebuild(): void {
    const realms = this.realms();
    const previous = this.sections;
    const next: Record<string, RoleSection[]> = {};

    realms.forEach((realm) => {
      const realmId = String(realm._id);
      const roles = this.rolesByProduct.get(this.productIdOf(realm)) ?? [];
      const allowed = new Set(this.customerEntry(realm)?.roles ?? []);

      const state = new Map<string, UserRoleAccess>();
      const prevRows = (previous[realmId] ?? []).flatMap((s) => s.rows);
      const savedEntry = this.value().find((v) => String(v.realm) === realmId);
      let defaultOn = false;

      if (prevRows.length) {
        prevRows.forEach((r) => state.set(r.code, r));
      } else if (savedEntry) {
        (savedEntry.roles ?? []).forEach((r) => state.set(r.code, r));
      } else {
        defaultOn = true;
      }

      next[realmId] = this.buildSections(roles, allowed, state, defaultOn);
    });

    this.sections = next;

    if (!realms.some((r) => String(r._id) === this.activeId())) {
      this.activeId.set(realms[0] ? String(realms[0]._id) : null);
    }
  }

  /** Same grouping as the SOD Access tab, limited to the customer's roles. */
  private buildSections(roles: any[], allowed: Set<string>, state: Map<string, UserRoleAccess>, defaultOn = false,): RoleSection[] {
    const byId = new Map(roles.map((r) => [String(r._id), r]));
    const usable = (r: any) => !!r && !r.isParent && allowed.has(r.code);
    const byName = (a: any, b: any) => String(a.name).localeCompare(String(b.name));
    const toRow = (r: any): RoleRow => {
      const s = state.get(r.code);
      if (!s && defaultOn) return { code: r.code, name: r.name, view: true, edit: true };
      const edit = !!s?.edit;
      return { code: r.code, name: r.name, view: edit || !!s?.view, edit };
    };

    const claimed = new Set<string>();
    const groups: RoleSection[] = [];

    roles
      .filter((r) => r.isParent)
      .forEach((parent) => {
        const children = (parent.childRoleIds ?? [])
          .map((c: any) => byId.get(String(c?._id ?? c)))
          .filter(usable)
          .sort(byName);
        if (!children.length) return;
        children.forEach((c: any) => claimed.add(String(c._id)));
        groups.push({ key: `group:${parent.code}`, label: parent.parentName || parent.name, rows: children.map(toRow) });
      });

    groups.sort((a, b) => String(a.label).localeCompare(String(b.label)));

    const singles = roles
      .filter((r) => usable(r) && !claimed.has(String(r._id)))
      .sort(byName)
      .map(toRow);

    return singles.length ? [{ key: 'singles', label: null, rows: singles }, ...groups] : groups;
  }

  /* ---------- Switch logic (edit implies view) ---------- */

  setField(row: RoleRow, field: AccessField, on: boolean): void {
    row[field] = on;
    if (field === 'edit' && on) row.view = true;
    if (field === 'view' && !on) row.edit = false;
  }

  setAll(rows: RoleRow[], field: AccessField, on: boolean): void {
    rows.forEach((r) => this.setField(r, field, on));
  }

  allOn(rows: RoleRow[], field: AccessField): boolean {
    return rows.length > 0 && rows.every((r) => r[field]);
  }

  rows(realmId: string): RoleRow[] {
    return (this.sections[realmId] ?? []).flatMap((s) => s.rows);
  }

  viewCount(realmId: string): number {
    return this.rows(realmId).filter((r) => r.view).length;
  }

  /* ---------- Used by the Add User dialog ---------- */

  getAccess(): UserRealmAccess[] {
    return this.realms().map((realm) => {
      const realmId = String(realm._id);
      return {
        realm: realmId,
        product: this.productIdOf(realm),
        productCode: this.productOf(realm)?.productCode ?? '',
        roles: this.rows(realmId)
          .filter((r) => r.view)
          .map((r) => ({ code: r.code, view: true, edit: r.edit })),
      };
    });
  }

  getValidationError(): string | null {
    if (this.readonly()) return null;
    this.submitted = true;

    if (this.loading()) return 'Access roles are still loading. Please wait a moment.';

    for (const realm of this.realms()) {
      const realmId = String(realm._id);
      if (this.loadFailed[this.productIdOf(realm)]) {
        this.activeId.set(realmId);
        return `Couldn't load access roles for ${realm.name}. Click Retry.`;
      }
      if (!this.viewCount(realmId)) {
        this.activeId.set(realmId);
        return `Give at least one role View access in ${realm.name}.`;
      }
    }
    return null;
  }

  sameProductCount(realmId: string): number {
    const pid = this.productIdOf(this.realms().find((r) => String(r._id) === String(realmId)));
    return this.realms().filter((r) => String(r._id) !== String(realmId) && this.productIdOf(r) === pid).length;
  }

  applyToSameProduct(realmId: string): void {
    const source = this.realms().find((r) => String(r._id) === String(realmId));
    const pid = this.productIdOf(source);
    const byCode = new Map(this.rows(realmId).map((r) => [r.code, r]));

    this.realms()
      .filter((r) => String(r._id) !== String(realmId) && this.productIdOf(r) === pid)
      .forEach((r) =>
        this.rows(String(r._id)).forEach((row) => {
          const src = byCode.get(row.code);
          row.view = !!src?.view;
          row.edit = !!src?.edit;
        }),
      );
  }
}