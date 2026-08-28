/**
 * Canonical list of permission resources and actions for RBAC.
 * Single source of truth, shared by the seed, the API guard helper, and
 * the permissions-matrix UI. A `resource` maps 1:1 to an API resource.
 */
export const RESOURCES = [
  "employees",
  "departments",
  "roles", // job-level table
  "users",
  "access_roles", // the RBAC roles themselves
  "customers",
  "products",
  "orders",
  "business_trips",
  "training",
  "loans",
  "benefits_plans",
  "benefits_enrollments",
  "benefits_claims",
  "onboarding_plans",
  "onboarding_templates",
  "time_off",
  "attendance",
  "cars",
  "carpool_requests",
  "audit_logs",
  "dashboard",
  "projects",
  "tasks",
  "capacity",
  "meetings",
] as const;
export type Resource = (typeof RESOURCES)[number];

export const ACTIONS = ["view", "create", "update", "delete"] as const;
export type Action = (typeof ACTIONS)[number];

export type ResourceAction = `${Resource}.${Action}`;

export const RESOURCE_LABELS: Record<Resource, string> = {
  employees: "Employees",
  departments: "Departments",
  roles: "Roles (job-level)",
  users: "User accounts",
  access_roles: "Access roles",
  customers: "Customers",
  products: "Products",
  orders: "Orders",
  business_trips: "Business trips",
  training: "Training",
  loans: "Loans",
  benefits_plans: "Benefits — plans",
  benefits_enrollments: "Benefits — enrollments",
  benefits_claims: "Benefits — claims",
  onboarding_plans: "Onboarding — plans",
  onboarding_templates: "Onboarding — templates",
  time_off: "Time off",
  attendance: "Attendance",
  cars: "Vehicle registry",
  carpool_requests: "Carpool requests",
  audit_logs: "Audit log",
  dashboard: "Dashboard",
  projects: "Projects",
  tasks: "Tasks",
  capacity: "Resource Capacity",
  meetings: "Meetings",
};