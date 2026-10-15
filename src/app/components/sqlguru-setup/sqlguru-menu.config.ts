export const SQLGURU_MENU_LIST: any[] = [
  {
    label: 'SQL Query',
    path: '/sql-query',
    icon: 'gamepad',
    iconImage: 'sql-query.svg',
    selected: false,
    children: [],
    code: "sql_query"
  },
  {
    label: 'Report Configuration',
    path: '/report-config',
    icon: 'folder',
    iconImage: 'report-configuration.svg',
    selected: false,
    children: [],
    code: "report_config"
  },
  {
    label: 'Report Catalog',
    path: "/report-catalog",
    selected: false,
    icon: 'insert_drive_file',
    iconImage: 'report-catalog.svg',
    children: [
      {
        label: 'Standard Reports',
        icon: 'dashboard',
        iconImage: 'report-catalog.svg',
        code: "global_reports",
        path: ``,
        selected: false,
        children: []
      },
      {
        label: 'My Reports',
        icon: 'supervised_user_circle',
        iconImage: 'report-catalog.svg',
        code: "your_reports",
        path: ``,
        selected: false,
        children: []
      }
    ],
    isReport: true,
    code: "report_catalog"
  },
  {
    label: 'License Management',
    path: "/license-management",
    icon: '',
    iconImage: 'license-management.svg',
    selected: false,
    code: "license_management",
    children: [
      {
        label: 'Dashboard',
        path: '/license-management/dashboard',
        icon: 'dashboard',
        iconImage:'dashboard.svg',
        code: "dashboard",
        selected: false
      },
      {
        label: 'Exclusion Condition',
        path: '/license-management/exclusion-condition',
        icon: 'insert_drive_file',
        iconImage: 'client-setup.svg',
        code: "exclusion_condition",
        selected: false,
        children: []
      },
      {
        label: 'Client Setup - Admin',
        path: '/license-management/client-admin',
        icon: 'insert_drive_file',
        iconImage: 'client-setup.svg',
        code: "client_admin",
        selected: false
      },
      {
        label: 'License Reports',
        path: '/license-management/license-report',
        icon: 'insert_drive_file',
        iconImage: 'license-reports.svg',
        code: "license_reports",
        selected: false
      },
      {
        label: 'Connection Data Sync',
        path: '/license-management/data-sync',
        icon: 'insert_drive_file',
        iconImage: 'license-reports.svg',
        code: "data_sync",
        selected: false
      }
    ]
  },
  {
    label: 'User Management',
    path: '/organization',
    icon: 'supervised_user_circle',
    iconImage: 'super-admin.svg',
    selected: false, children: [],
    code: "organization"
  },
  {
    label: 'My Exports',
    path: '/my-exports',
    icon: 'download',
    iconImage: 'license-reports.svg',
    selected: false,
    children: [],
    code: "my_exports"
  }
];