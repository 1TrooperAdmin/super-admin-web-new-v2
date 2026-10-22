import { Component, input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TreeNode } from 'primeng/api';
import { TreeTableModule } from 'primeng/treetable';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { SQLGURU_MENU_LIST } from './sqlguru-menu.config';

@Component({
  selector: 'app-sqlguru-setup',
  imports: [FormsModule, TreeTableModule, ToggleSwitchModule],
  templateUrl: './sqlguru-setup.html',
  styleUrl: './sqlguru-setup.scss',
})
export class SqlguruSetup implements OnInit {
  embedded = input(false);
  initialMenu = input<any[] | null>(null);
  readonly = input(false);

  nodes: TreeNode[] = [];

  ngOnInit() {
    const saved = this.initialMenu() ? this.collectLeafKeys(this.initialMenu()!) : null;
    this.nodes = SQLGURU_MENU_LIST.map((m) => this.toNode(m, saved));
  }

  private keyOf(item: any): string {
    return item.code ?? item.path ?? item.label;
  }

  private collectLeafKeys(items: any[], out = new Set<string>()): Set<string> {
    items.forEach((i) =>
      i.children?.length ? this.collectLeafKeys(i.children, out) : out.add(this.keyOf(i)),
    );
    return out;
  }

  private toNode(item: any, saved: Set<string> | null): TreeNode {
    const children = (item.children ?? []).map((c: any) => this.toNode(c, saved));
    const enabled = children.length
      ? children.some((c: TreeNode) => c.data.enabled)
      : saved
        ? saved.has(this.keyOf(item))
        : true;
    return {
      data: { label: item.label, enabled, raw: item },
      children,
      leaf: !children.length,
    };
  }

  onToggle(node: TreeNode, checked: boolean) {
    this.setAll(node, checked);
    this.syncParents(this.nodes);
  }

  private setAll(node: TreeNode, value: boolean) {
    node.data.enabled = value;
    node.children?.forEach((c) => this.setAll(c, value));
  }

  private syncParents(nodes: TreeNode[]) {
    nodes.forEach((n) => {
      if (n.children?.length) {
        this.syncParents(n.children);
        n.data.enabled = n.children.some((c) => c.data.enabled);
      }
    });
  }

  private build(nodes: TreeNode[]): any[] {
    return nodes.flatMap((n) => {
      if (n.children?.length) {
        const kids = this.build(n.children);
        return kids.length ? [{ ...n.data.raw, children: kids }] : [];
      }
      return n.data.enabled ? [{ ...n.data.raw }] : [];
    });
  }

  getMenuList(): any[] {
    return this.build(this.nodes);
  }

  getValidationError(): string | null {
    return this.getMenuList().length ? null : 'Enable at least one SQLGuru menu.';
  }
}