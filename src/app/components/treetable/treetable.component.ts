import { Component, EventEmitter, Input, Output, SimpleChanges, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TreeNode } from 'primeng/api';
import { TreeTableModule } from 'primeng/treetable';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

@Component({
  selector: 'app-treetable',
  standalone: true,
  imports: [CommonModule, FormsModule, TreeTableModule, ToggleSwitchModule],
  templateUrl: './treetable.component.html',
  styleUrl: './treetable.component.scss',
})
export class TreeTableComponent implements OnChanges {
  @Input() tableData: any;
  @Input() disabled = false;
  @Input() viewMode = false;
  @Input() tableColumns: any[] = [];
  @Output() statusToggled = new EventEmitter<any>();

  displayColumns: any[] = [];
  treeData: TreeNode[] = [];
  currentExpandedNode: any = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tableColumns']) {
      this.displayColumns = this.tableColumns ?? [];
    }

    if (changes['tableData'] || changes['viewMode']) {
      this.rebuildTree();
    }
  }

  private rebuildTree(): void {
    if (!this.tableData) {
      this.treeData = [];
      return;
    }

    // viewMode = true  -> tableData is already the flat roles array
    // viewMode = false -> tableData is a wrapper object like { access: [...] }
    const source = this.viewMode ? this.tableData : this.tableData?.access;

    this.treeData = this.convertRolesToTree(source ?? []);
  }

  convertRolesToTree(accessArray: any[]): TreeNode[] {
    if (!Array.isArray(accessArray)) {
      return [];
    }

    return accessArray
      .filter((role) => role.name !== 'Super Admin')
      .map((role) => {
        const node: TreeNode = {
          data: {
            key: role.key,
            accessPage: role.name,
            routerKey: role?.routerKey,
            excludedKeys: role?.excludedKeys,
            view: role.viewMode,
            edit: role.editMode,
          },
          leaf: !(role.haveSubMenu || role.haveCard),
        };

        if (role.haveSubMenu && role.subMenus?.length) {
          node.children = role.subMenus.map((sub: any) => {
            const subNode: TreeNode = {
              data: {
                key: sub.key,
                accessPage: sub.name,
                routerKey: sub?.routerKey,
                excludedKeys: sub?.excludedKeys,
                view: sub.viewMode,
                edit: sub.editMode,
              },
              leaf: !sub.haveCard,
            };

            if (sub.haveCard && sub.cards?.length) {
              subNode.children = sub.cards.map((card: any) => ({
                data: {
                  key: card.key,
                  accessPage: card.name,
                  routerKey: card?.routerKey,
                  excludedKeys: card?.excludedKeys,
                  view: card.viewMode,
                  edit: card.editMode,
                },
                leaf: true,
              }));
            }

            return subNode;
          });
        }

        if (role.haveCard && role.cards?.length) {
          node.children = role.cards.map((card: any) => ({
            data: {
              key: card.key,
              accessPage: card.name,
              routerKey: card?.routerKey,
              excludedKeys: card?.excludedKeys,
              view: card.viewMode,
              edit: card.editMode,
            },
            leaf: true,
          }));
        }

        return node;
      });
  }

  normalizeToBoolean(value: any): boolean {
    return value === true || value === 'true';
  }

  isParentDisabled(rowNode: any, mode: 'view' | 'edit'): boolean {
    if (!rowNode.parent) return false;
    const parentData = rowNode.parent.data;
    return !this.normalizeToBoolean(parentData[mode]);
  }

  onToggle(event: any, rowData: any, field: 'view' | 'edit', rowNode: any): void {
    const value = event.checked;
    rowData[field] = value;

    if (field === 'view' && !value) {
      rowData.edit = false;
    }

    this.updateChildren(rowNode.node.children, field, value);

    const updatedAccessData = this.reverseTreeToAccessStructure(this.treeData);
    this.statusToggled.emit(updatedAccessData);
  }

  updateChildren(children: any | undefined, field: 'view' | 'edit', value: boolean): void {
    if (!children) return;

    for (const child of children) {
      child.data[field] = value;

      if (field === 'view' && !value) {
        child.data.edit = false;
      }

      this.updateChildren(child.children, field, value);
    }
  }

  reverseTreeToAccessStructure(treeNodes: any[]): any[] {
    return treeNodes.map((node) => {
      const accessItem: any = {
        name: node.data.accessPage,
        key: node.data.key,
        viewMode: node.data.view,
        editMode: node.data.edit,
        routerKey: node.data?.routerKey,
        excludedKeys: node.data?.excludedKeys,
        status: true,
      };

      if (node.children && node.children.length > 0) {
        const areAllLeaf = node.children.every((child: any) => child.leaf);

        if (areAllLeaf) {
          accessItem.haveCard = true;
          accessItem.cards = node.children.map((card: any) => ({
            name: card.data.accessPage,
            key: card.data.key,
            viewMode: card.data.view,
            routerKey: card.data?.routerKey,
            excludedKeys: card.data?.excludedKeys,
            editMode: card.data.edit,
            status: true,
          }));
        } else {
          accessItem.haveSubMenu = true;
          accessItem.subMenus = node.children.map((sub: any) => {
            const subItem: any = {
              name: sub.data.accessPage,
              key: sub.data.key,
              routerKey: sub.data?.routerKey,
              excludedKeys: sub.data?.excludedKeys,
              viewMode: sub.data.view,
              editMode: sub.data.edit,
              status: true,
            };

            if (sub.children && sub.children.length > 0) {
              subItem.haveCard = true;
              subItem.cards = sub.children.map((card: any) => ({
                name: card.data.accessPage,
                key: card.data.key,
                routerKey: card.data?.routerKey,
                excludedKeys: card.data?.excludedKeys,
                viewMode: card.data.view,
                editMode: card.data.edit,
                status: true,
              }));
            }

            return subItem;
          });
        }
      }

      return accessItem;
    });
  }

  onNodeExpand(event: any) {
    if (this.currentExpandedNode && this.currentExpandedNode !== event.node) {
      this.currentExpandedNode.expanded = false;
      this.collapseAllChildren(this.currentExpandedNode);
    }

    this.currentExpandedNode = event.node;
    this.currentExpandedNode.expanded = true;
  }

  onNodeCollapse(event: any) {
    if (this.currentExpandedNode === event.node) {
      this.currentExpandedNode = null;
    }
  }

  collapseAllChildren(node: any) {
    if (node.children) {
      node.children.forEach((child: any) => {
        child.expanded = false;
        this.collapseAllChildren(child);
      });
    }
  }

  onTogglerClick(event: Event, rowNode: any) {
    event.stopPropagation();

    if (rowNode.expanded) {
      rowNode.expanded = false;
      this.currentExpandedNode = null;
    } else {
      if (this.currentExpandedNode && this.currentExpandedNode !== rowNode) {
        this.currentExpandedNode.expanded = false;
        this.collapseAllChildren(this.currentExpandedNode);
      }
      rowNode.expanded = true;
      this.currentExpandedNode = rowNode;
    }
  }
}