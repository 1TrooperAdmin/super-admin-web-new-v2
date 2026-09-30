export const identityRolesConfig = {
  access: [
    {
      name: "Dashboard",
      key: "dashboard",
      routerKey: '/dashboard',
      excludedKeys: ['/request-access/access/requested-history'],
      status: true,
      viewMode: true,
      editMode: true,
      haveCard: true,
      cards: [
        {
          name: "Active Users",
          key: "active",
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Inactive Users",
          key: "inactive",
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Without Manager",
          key: "without-manager",
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Orphan Accounts",
          key: "orphan",
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Pending Certifications",
          key: "pending-certification",
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Pending Approval",
          key: "awaiting-approval",
          status: true,
          viewMode: true,
          editMode: true,
        },
      ]
    },
    {
      name: "Control Management",
      key: "control_management",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        {
          name: "WhatIf Analysis Request",
          key: "whatif_analysis_request",
          routerKey: "/control-management/whatif-analysis-request",
          status: true,
          viewMode: true,
          editMode: true
        },
        {
          name: "WhatIf Analysis Report",
          key: "whatif_analysis_report",
          routerKey: "/control-management/whatif-analysis-report",
          status: true,
          viewMode: true,
          editMode: true
        }
      ]
    },
    {
      name: "Request Access",
      key: "request_access",
      routerKey: '/request-access/request-access-home/manage-request-access',
      excludedKeys: ['/request-access/access/requested-history'],
      status: true,
      viewMode: true,
      editMode: true,
      haveCard: true,
      features: [
        { name: 'Bypass SOD', key: 'bypass_sod', status: false },
        { name: 'Override Workflow', key: 'override_workflow', status: false },
        { name: 'Start Date', key: 'start_date', status: false },
        { name: 'End Date', key: 'end_date', status: false }
      ],
      cards: [
        {
          name: "Create Access Request",
          key: "request_access",
          routerKey: '/request-access/access/my-request-access',
          excludedKeys: ["/request-access/request-access-home/manage-request-access"],
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Request Revoke",
          key: "request_revoke",
          routerKey: '/request-access/access/request-revoke',
          excludedKeys: ["/request-access/request-access-home/manage-request-access"],
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Elevated Access",
          key: "elevated_access",
          routerKey: '/request-access/access/elevated-access',
          excludedKeys: ["/request-access/request-access-home/manage-request-access"],
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "View My Current Access",
          key: "current_access",
          routerKey: '/request-access/access/view-existing',
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Pending Approval",
          key: "awaiting_approval",
          routerKey: '/request-access/approval/awaiting-approval',
          excludedKeys: ['/request-access/verify-self-requests'],
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Approval History",
          key: "approval_history",
          routerKey: '/request-access/approval/approval',
          status: true,
          viewMode: true,
          editMode: true,
        },
      ]
    },
    {
      name: "Manage Job",
      key: "manage_job",
      routerKey: '/manage-jobs',
      status: true,
      viewMode: true,
      editMode: true,
    },
    {
      name: "Job Title to Role Mapping",
      key: "jobtitle_rolemapping",
      routerKey: '/system-configuration/jobTitle-to-roleMapping',
      status: true,
      viewMode: true,
      editMode: true
    },
    {
      name: "System Configuration",
      key: "system_configuration",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        { name: "Manage Job Title", key: "manage_persona", routerKey: '/system-configuration/persona', status: true, viewMode: true, editMode: true },
        { name: "Security Role Mapping", key: "security_role_mapping", routerKey: '/system-configuration/security-context', status: true, viewMode: true, editMode: true },
        { name: "Role Details", key: "role_details", routerKey: '/system-configuration/role-details', status: true, viewMode: true, editMode: true },
        // { name: "Job Title to Role Mapping", key: "jobtitle_rolemapping", routerKey: '/system-configuration/jobTitle-to-roleMapping', status: true, viewMode: true, editMode: true },
        { name: "Manage User Groups", key: "manage_user_groups", routerKey: '/system-configuration/user-groups', status: true, viewMode: true, editMode: true },
        { name: "Manage Workflow", key: "manage_workflow", routerKey: '/system-configuration/workflow', status: true, viewMode: true, editMode: true },
        { name: "Datasource Configuration", key: "datasource_configuration", routerKey: '/system-configuration/datasource-config', status: true, viewMode: true, editMode: true },
        { name: "On Prem Agent", key: "onPrem_agent", routerKey: '/system-configuration/onprem-agent', status: true, viewMode: true, editMode: true },
      ]
    },
    {
      name: "Campaign Management",
      key: "campaign_management",
      status: true,
      routerKey: '/access-certification/access-reviews',
      haveCard: true,
      viewMode: true,
      editMode: true,
      excludedKeys: ["/access-certification/access-reviews/create-campaign", "/access-certification/access-reviews/verify", "/access-certification/access-reviews/campaign-status"],
      cards: [
        {
          name: "Campaign",
          key: "campaign",
          routerKey: '/access-certification/access-reviews/campaign',
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Pending Certifications",
          key: "pending_requests",
          routerKey: '/access-certification/access-reviews/pending-requests',
          status: true,
          viewMode: true,
          editMode: true,
        },
        {
          name: "Campaign History",
          key: "campaign_history",
          routerKey: '/access-certification/access-reviews/campagin-history',
          status: true,
          viewMode: true,
          editMode: true,
        },
      ]
    },
    {
      name: "Reports",
      key: "reports",
      routerKey: '/reports/manage-reports',
      status: true,
      viewMode: true,
      editMode: true
    },

    {
      name: "Directory",
      key: "directory",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        { name: "Users", key: "users", routerKey: '/directory/users', status: true, viewMode: true, editMode: true },
        { name: "Identity Accounts", key: "identity_accounts", routerKey: '/directory/identity-accounts', status: true, viewMode: true, editMode: true },
      ]
    },
    {
      name: "Roles & Entitlements",
      key: "roles_entitlements",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        { name: "Manage Roles", key: "manage_roles", routerKey: '/roles-and-entitlements/manage-roles', status: true, viewMode: true, editMode: true },
        { name: "Manage Entitlements", key: "manage_entitlements", routerKey: '/roles-and-entitlements/manage-entitlements', status: true, viewMode: true, editMode: true }
      ]
    },

    {
      name: "Organization Admin",
      key: "client_admin",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        { name: "Manage Source", key: "manage_source", routerKey: '/client-admin/manage-source', status: true, viewMode: true, editMode: true },
        { name: "Manage Target", key: "manage_target", routerKey: '/client-admin/manage-target', status: true, viewMode: true, editMode: true },
        { name: "User Management", key: "client_admin_user_management", routerKey: '/client-admin/admin-userManagement', status: true, viewMode: true, editMode: true },
        { name: "Manage Trooper Roles", key: "manage_trooper_roles", routerKey: '/client-admin/trooper-roles', status: true, viewMode: true, editMode: true },
        { name: "User & Role Provisioning Interface", key: "identity_access_management", routerKey: '/client-admin/identity-access-management', status: true, viewMode: true, editMode: true }
      ]
    },
    {
      name: "Deligation Setup",
      key: "delegation_setup",
      routerKey: '/admin-setup/delegation-setup',
      status: true,
      viewMode: true,
      editMode: true
    },
    {
      name: "Manage Audit Trail",
      key: "manage_audit_trail",
      routerKey: '/manage-audit-trail',
      status: true,
      viewMode: true,
      editMode: true
    },
    {
      name: "Admin Setup",
      key: "admin_setup",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        { name: "Email Template", key: "email_template", routerKey: '/admin-setup/email-template', status: true, viewMode: true, editMode: true },
        { name: "Announcement Banners", key: "announcement_banners", routerKey: '/admin-setup/announcement-banners', status: true, viewMode: true, editMode: true },
      ]
    },

    {
      name: "Super Admin",
      key: "super_admin",
      status: true,
      haveSubMenu: true,
      viewMode: true,
      editMode: true,
      subMenus: [
        { name: "User Management", key: "super_admin_user_management", routerKey: '/super-admin/user-management', status: false, viewMode: false, editMode: false },
        { name: "Client Configuration", key: "client_configuration", routerKey: '/super-admin/client-configuration', status: false, viewMode: false, editMode: false }
      ]
    }
  ]
};

export const cardsKey = [
  'manage_request_access',
  'request_access',
  'request-revoke',
  'request_status',
  'elevated_access',
  'current_access',
  'approval_history',
  'awaiting_approval',
  'campaign',
  'pending_requests',
  'campaign_history',
  "request_revoke",
  "active",
  "inactive",
  "without-manager",
  "orphan",
  "pending-certification",
  "awaiting-approval"
]