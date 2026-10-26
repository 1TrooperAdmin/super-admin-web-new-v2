import { Component, effect, inject, input, signal, untracked, DestroyRef } from '@angular/core';
import { TreeNode } from 'primeng/api';
import { TreeModule } from 'primeng/tree';
import { ButtonModule } from 'primeng/button';
import { Subscription, forkJoin, of, catchError, map } from 'rxjs';
import { RolesService } from '../roles/role-service';

/** Saved per SOD product: codes of the enabled roles (child and standalone roles only, never parents). */
export interface SodProductAccess {
  product: string;
  productCode: string;
  roles: string[];
}

@Component({
  selector: 'app-sod-access',
  imports: [TreeModule, ButtonModule],
  templateUrl: './sod-access.html',
  styleUrl: './sod-access.scss',
})
export class SodAccess {
  private rolesService = inject(RolesService);

  /** The SOD products selected for this customer (objects with _id, name, productCode). */
  products = input<any[]>([]);
  /** Previously chosen access, passed back when the user returns to this step. */
  initialAccess = input<SodProductAccess[]>([]);

  /** Tabs are keyed by product _id. */
  activeId = signal<string | null>(null);
  loading = signal(false);
  submitted = false;

  nodes: Record<string, TreeNode[]> = {};
  selection: Record<string, TreeNode[]> = {};
  loadFailed: Record<string, boolean> = {};

  private builtFor = '';
  private loadSub?: Subscription;
  readonly = input(false);

  constructor() {
    // Load roles only when the set of selected products actually changes.
    effect(() => {
      const products = this.products();
      const initial = this.initialAccess();
      const key = products.map((p) => p._id).join('|');
      if (key === this.builtFor) return;
      this.builtFor = key;
      untracked(() => this.load(products, initial));
    });

    inject(DestroyRef).onDestroy(() => this.loadSub?.unsubscribe());
  }

  private load(products: any[], initial: SodProductAccess[]): void {
    this.loadSub?.unsubscribe();

    // Keep ticks already made on this screen for products that are still selected
    const previous: Record<string, string[]> = {};
    Object.entries(this.selection).forEach(([id, sel]) => (previous[id] = this.toEnabledCodes(sel)));

    if (!products.length) {
      this.nodes = {};
      this.selection = {};
      this.loadFailed = {};
      this.activeId.set(null);
      return;
    }

    this.loading.set(true);

    this.loadSub = forkJoin(
      products.map((p) =>
        this.rolesService.getRolesForDD({ product: p._id }).pipe(
          map((res: any) => ({ p, roles: res?.status ? (res.data ?? []) : [], failed: !res?.status })),
          catchError(() => of({ p, roles: [] as any[], failed: true })),
        ),
      ),
    ).subscribe((results) => {
      const nodes: Record<string, TreeNode[]> = {};
      const selection: Record<string, TreeNode[]> = {};
      const failed: Record<string, boolean> = {};

      results.forEach(({ p, roles, failed: loadFailed }) => {
        const id = p._id;
        nodes[id] = this.buildTree(roles);
        failed[id] = loadFailed;

        // Priority: ticks made on this screen → access passed in → everything enabled (new customer)
        const saved = initial.find((a) => a.product === id || a.productCode === p.productCode)?.roles;
        const enabled = previous[id] ?? saved ?? this.allItemCodes(nodes[id]);

        selection[id] = this.toSelection(nodes[id], enabled);
      });

      this.nodes = nodes;
      this.selection = selection;
      this.loadFailed = failed;

      if (!products.some((p) => p._id === this.activeId())) {
        this.activeId.set(products[0]?._id ?? null);
      }
      this.loading.set(false);
    });
  }

  retry(): void {
    this.builtFor = '';
    this.load(this.products(), this.initialAccess());
  }

  /* ---------- Tree building ---------- */

  /**
   * Roles of ONE product → tree.
   * - Parent roles become groups, with the children that also belong to this product.
   * - A parent with no children in this product is left out.
   * - Roles not under any parent (in this product) are shown at the top level.
   */
  private buildTree(roles: any[]): TreeNode[] {
    const byId = new Map(roles.map((r) => [String(r._id), r]));
    const claimed = new Set<string>();
    const byName = (a: any, b: any) => String(a.name).localeCompare(String(b.name));

    const groups: TreeNode[] = [];
    roles
      .filter((r) => r.isParent)
      .forEach((parent) => {
        const children = (parent.childRoleIds ?? [])
          .map((c: any) => byId.get(String(c?._id ?? c)))
          .filter((c: any) => c && !c.isParent)
          .sort(byName);

        if (!children.length) return;
        children.forEach((c: any) => claimed.add(String(c._id)));

        groups.push({
          key: `group:${parent.code}`,
          label: parent.parentName || parent.name,
          data: { type: 'group', role: parent },
          expanded: true,
          selectable: !this.readonly(),
          children: children.map((c: any) => this.itemNode(c)),
        });
      });

    const singles = roles
      .filter((r) => !r.isParent && !claimed.has(String(r._id)))
      .map((r) => this.itemNode(r));

    return [...groups, ...singles].sort((a, b) => String(a.label).localeCompare(String(b.label)));
  }

  private itemNode(role: any): TreeNode {
    return { key: role.code, label: role.name, data: { type: 'item', role }, selectable: !this.readonly() };
  }

  /* ---------- UI actions ---------- */

  selectAll(id: string): void {
    this.selection[id] = this.toSelection(this.nodes[id] ?? [], this.allItemCodes(this.nodes[id] ?? []));
  }

  clear(id: string): void {
    this.selection[id] = this.toSelection(this.nodes[id] ?? [], []);
  }

  enabledCount(id: string): number {
    return this.toEnabledCodes(this.selection[id] ?? []).length;
  }

  totalCount(id: string): number {
    return this.allItemCodes(this.nodes[id] ?? []).length;
  }

  /* ---------- Used by the parent step ---------- */

  /** Enabled role codes per SOD product, ready to save as customer.sod_properties.access. */
  getAccess(): SodProductAccess[] {
    return this.products().map((p) => ({
      product: p._id,
      productCode: p.productCode,
      roles: this.toEnabledCodes(this.selection[p._id] ?? []),
    }));
  }

  /** Returns why the step is incomplete, or null when valid. */
  getValidationError(): string | null {
    if (this.readonly()) return null;
    this.submitted = true;

    if (this.loading()) return 'Access roles are still loading. Please wait a moment.';

    for (const p of this.products()) {
      const id = p._id;
      if (this.loadFailed[id]) {
        this.activeId.set(id);
        return `Couldn't load access roles for ${p.name}. Click Retry.`;
      }
      if (!this.totalCount(id)) {
        this.activeId.set(id);
        return `No access roles exist for ${p.name}. Create them in Access Roles first.`;
      }
      if (!this.enabledCount(id)) {
        this.activeId.set(id);
        return `Enable at least one role for ${p.name}.`;
      }
    }
    return null;
  }

  /* ---------- Conversions ---------- */

  /** Enabled codes → p-tree selection. Groups are fully or partly checked based on their children. */
  private toSelection(nodes: TreeNode[], enabled: string[]): TreeNode[] {
    const on = new Set(enabled);
    const selected: TreeNode[] = [];

    nodes.forEach((n) => {
      if (n.data?.type === 'group') {
        const children = n.children ?? [];
        children.forEach((c) => {
          c.partialSelected = false;
          if (on.has(c.key!)) selected.push(c);
        });
        const count = children.filter((c) => on.has(c.key!)).length;
        n.partialSelected = count > 0 && count < children.length;
        if (children.length && count === children.length) selected.push(n);
      } else {
        n.partialSelected = false;
        if (on.has(n.key!)) selected.push(n);
      }
    });

    return selected;
  }

  /** p-tree selection → enabled role codes (groups are never saved). */
  private toEnabledCodes(selection: TreeNode[]): string[] {
    return selection.filter((n) => n.data?.type === 'item').map((n) => n.key!);
  }

  private allItemCodes(nodes: TreeNode[]): string[] {
    return nodes.flatMap((n) => (n.data?.type === 'group' ? (n.children ?? []).map((c) => c.key!) : [n.key!]));
  }
}