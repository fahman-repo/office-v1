import { db, schema } from "./index";
import { sql, eq } from "drizzle-orm";
import { hash } from "@node-rs/argon2";
import {
  LEAVE_REQUEST_STATUSES,
  PERMIT_TYPES,
} from "./schema/time-off";
import type { ClaimCategory } from "./schema/benefits";
import {
  RESOURCES,
  ACTIONS,
  type Resource,
  type Action,
} from "./permissions-catalog";

const DEV_DEFAULT_PASSWORD = "office123";

const ARGON2_PARAMS = {
  algorithm: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const FIRST_NAMES = [
  "Olivia", "Liam", "Emma", "Noah", "Amelia", "Oliver", "Sophia", "Elijah",
  "Charlotte", "James", "Ava", "William", "Mia", "Benjamin", "Harper",
  "Lucas", "Evelyn", "Henry", "Luna", "Theodore",
];
const LAST_NAMES = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller",
  "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez",
  "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
];
const COMPANIES = [
  "Acme Inc", "Globex", "Initech", "Umbrella", "Hooli", "Stark Industries",
  "Wayne Enterprises", "Wonka", "Cyberdyne", "Massive Dynamic",
  "Pied Piper", "Soylent", "Tyrell", "Vandelay", "Dunder Mifflin",
  "Bluth Co", "Vandelay Industries", "Pendant Publishing",
];
const CATEGORIES = ["Electronics", "Apparel", "Home", "Books", "Sports", "Beauty"];
const PRODUCT_NAMES: Record<string, string[]> = {
  Electronics: ["Wireless Earbuds", "Smart Watch", "USB-C Hub", "Mechanical Keyboard", "4K Webcam"],
  Apparel: ["Cotton T-Shirt", "Denim Jacket", "Running Shoes", "Wool Beanie", "Hoodie"],
  Home: ["Coffee Mug", "Throw Blanket", "Desk Lamp", "Aroma Diffuser", "Wall Clock"],
  Books: ["TypeScript Handbook", "Drizzle Patterns", "Next.js in Action", "SQL Mastery", "Tailwind Reference"],
  Sports: ["Yoga Mat", "Resistance Bands", "Foam Roller", "Water Bottle", "Jump Rope"],
  Beauty: ["Face Serum", "Lip Balm", "Hair Oil", "Sunscreen", "Beard Wax"],
};
const ORDER_STATUSES = ["pending", "processing", "completed", "completed", "completed", "refunded", "cancelled"] as const;

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function seed() {
  console.log("Resetting tables…");
  await db.delete(schema.benefitClaims);
  await db.delete(schema.benefitDependents);
  await db.delete(schema.benefitEnrollments);
  await db.delete(schema.benefitPlanTiers);
  await db.delete(schema.benefitPlans);
  await db.delete(schema.trainingEnrollments);
  await db.delete(schema.trainings);
  await db.delete(schema.attendanceLogs);
  await db.delete(schema.leaveRequests);
  await db.delete(schema.permitRequests);
  await db.delete(schema.leaveBalances);
  await db.delete(schema.carpoolRequests);
  await db.delete(schema.cars);
  await db.delete(schema.businessTrips);
  await db.delete(schema.loanPayments);
  await db.delete(schema.employeeLoans);
  await db.delete(schema.taskTimeLogs);
  await db.delete(schema.tasks);
  await db.delete(schema.projects);
  await db.delete(schema.orders);
  await db.delete(schema.products);
  await db.delete(schema.customers);
  await db.delete(schema.permissions);
  await db.delete(schema.users);
  await db.delete(schema.onboardingPlanTasks);
  await db.delete(schema.onboardingPlans);
  await db.delete(schema.onboardingTemplateTasks);
  await db.delete(schema.onboardingTemplates);
  await db.delete(schema.employees);
  await db.delete(schema.roles);
  await db.delete(schema.departments);
  await db.delete(schema.permissionRoles);

  console.log("Seeding users…");
  const userRows = Array.from({ length: 10 }, (_, i) => ({
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    email: `user${i + 1}@office.dev`,
    role: pick(["admin", "member", "viewer"] as const),
  }));
  await db.insert(schema.users).values([
    ...userRows,
    { name: "Admin User", email: "admin@office.dev", role: "admin" as const },
  ]);

  console.log("Setting dev passwords…");
  const defaultHash = await hash(DEV_DEFAULT_PASSWORD, ARGON2_PARAMS);
  await db
    .update(schema.users)
    .set({
      passwordHash: defaultHash,
      mustResetPassword: true,
      emailVerified: true,
    });

  console.log("Seeding customers…");
  const customerRows = Array.from({ length: 25 }, (_, i) => ({
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    email: `customer${i + 1}@${pick(["gmail.com", "outlook.com", "yahoo.com", "proton.me"])}`,
    company: pick(COMPANIES),
    phone: `+1-555-${String(rand(100, 999))}-${String(rand(1000, 9999))}`,
    status: pick(["active", "active", "active", "inactive", "churned"] as const),
  }));
  const customers = await db.insert(schema.customers).values(customerRows).returning();

  console.log("Seeding products…");
  const productRows: Array<{
    name: string;
    sku: string;
    description: string;
    price: number;
    stock: number;
    status: "active" | "draft" | "archived";
    category: string;
  }> = [];
  for (const category of CATEGORIES) {
    for (const name of PRODUCT_NAMES[category]!) {
      productRows.push({
        name,
        sku: `${category.slice(0, 3).toUpperCase()}-${rand(100, 999)}`,
        description: `High-quality ${name.toLowerCase()} for everyday use.`,
        price: Number((Math.random() * 200 + 10).toFixed(2)),
        stock: rand(0, 200),
        status: pick(["active", "active", "active", "draft", "archived"] as const),
        category,
      });
    }
  }
  const products = await db.insert(schema.products).values(productRows).returning();

  console.log("Seeding orders…");
  const activeProducts = products.filter((p) => p.status === "active");
  const orderRows = Array.from({ length: 50 }, () => {
    const product = pick(activeProducts);
    const quantity = rand(1, 5);
    return {
      customerId: pick(customers).id,
      productId: product.id,
      quantity,
      unitPrice: product.price,
      total: Number((product.price * quantity).toFixed(2)),
      status: pick(ORDER_STATUSES),
      createdAt: new Date(Date.now() - rand(0, 60) * 24 * 60 * 60 * 1000),
    };
  });
  await db.insert(schema.orders).values(orderRows);

  console.log("Seeding departments…");
  const DEPT_NAMES = [
    "Engineering", "Product", "Design", "Marketing", "Sales",
    "Customer Success", "People & Culture", "Finance", "Operations", "Legal",
  ];
  const insertedDepts = await db
    .insert(schema.departments)
    .values(DEPT_NAMES.map((name) => ({ name, description: `${name} department` })))
    .returning();
  const eng = insertedDepts.find((d) => d.name === "Engineering")!;
  const mkt = insertedDepts.find((d) => d.name === "Marketing")!;
  await db.insert(schema.departments).values([
    { name: "Platform", description: "Platform engineering", parentId: eng.id },
    { name: "Product Eng", description: "Product engineering", parentId: eng.id },
    { name: "Growth", description: "Growth marketing", parentId: mkt.id },
  ]);
  const allDepts = await db.select().from(schema.departments);

  console.log("Seeding roles…");
  const ROLE_SEED = [
    { name: "Intern", level: 1, description: "Internship role" },
    { name: "Individual Contributor", level: 2, description: "Standard IC" },
    { name: "Senior IC", level: 3, description: "Senior individual contributor" },
    { name: "Team Lead", level: 4, description: "Team lead / EM" },
    { name: "Manager", level: 4, description: "People manager" },
    { name: "Director", level: 5, description: "Department director" },
    { name: "VP", level: 6, description: "Vice president" },
    { name: "C-Suite", level: 7, description: "Executive", isSystem: true },
    { name: "HR Manager", level: 4, description: "HR business partner", isHr: true },
    { name: "Head of People", level: 6, description: "Head of People & Culture", isHr: true },
    { name: "Ops Manager", level: 4, description: "Operations / General Affairs", isOps: true },
    { name: "Head of Operations", level: 6, description: "Head of Operations", isOps: true },
  ];
  const insertedRoles = await db.insert(schema.roles).values(ROLE_SEED).returning();

  console.log("Seeding permission roles…");
  const PERMISSION_ROLE_SEED = [
    { name: "Admin", description: "Full access. Mirrors the users.role='admin' bypass.", isSystem: true },
    { name: "Member", description: "Standard employee access: view most resources; create/update on personal workflows.", isSystem: true },
    { name: "Viewer", description: "Read-only window into operational resources.", isSystem: true },
  ];
  const insertedPermissionRoles = await db
    .insert(schema.permissionRoles)
    .values(PERMISSION_ROLE_SEED)
    .returning();
  const adminPR = insertedPermissionRoles.find((r) => r.name === "Admin")!;
  const memberPR = insertedPermissionRoles.find((r) => r.name === "Member")!;
  const viewerPR = insertedPermissionRoles.find((r) => r.name === "Viewer")!;

  const grant = (roleId: string, grants: Array<[Resource, Action]>) =>
    grants.map(([resource, action]) => ({ roleId, resource, action }));

  const ADMIN_GRANTS: Array<[Resource, Action]> = [];
  for (const r of RESOURCES) for (const a of ACTIONS) ADMIN_GRANTS.push([r, a]);

  const MEMBER_GRANTS: Array<[Resource, Action]> = [
    ["dashboard", "view"],
    ["employees", "view"], ["departments", "view"], ["roles", "view"],
    ["customers", "view"], ["products", "view"], ["orders", "view"],
    ["business_trips", "view"], ["business_trips", "create"], ["business_trips", "update"],
    ["training", "view"],
    ["loans", "view"], ["loans", "create"],
    ["benefits_plans", "view"],
    ["benefits_enrollments", "view"], ["benefits_enrollments", "create"], ["benefits_enrollments", "update"],
    ["benefits_claims", "view"], ["benefits_claims", "create"], ["benefits_claims", "update"],
    ["onboarding_plans", "view"], ["onboarding_templates", "view"],
    ["time_off", "view"], ["time_off", "create"], ["time_off", "update"],
    ["attendance", "view"], ["attendance", "create"], ["attendance", "update"],
    ["cars", "view"],
    ["carpool_requests", "view"], ["carpool_requests", "create"], ["carpool_requests", "update"],
    ["projects", "view"], ["projects", "create"], ["projects", "update"],
    ["tasks", "view"], ["tasks", "create"], ["tasks", "update"],
    ["capacity", "view"],
    ["meetings", "view"], ["meetings", "create"], ["meetings", "update"], ["meetings", "delete"],
  ];

  const VIEWER_GRANTS: Array<[Resource, Action]> = [
    ["dashboard", "view"],
    ["employees", "view"], ["departments", "view"], ["roles", "view"],
    ["customers", "view"], ["products", "view"], ["orders", "view"],
    ["business_trips", "view"],
    ["training", "view"],
    ["loans", "view"],
    ["benefits_plans", "view"], ["benefits_enrollments", "view"], ["benefits_claims", "view"],
    ["onboarding_plans", "view"], ["onboarding_templates", "view"],
    ["time_off", "view"],
    ["attendance", "view"],
    ["cars", "view"],
    ["carpool_requests", "view"],
    ["projects", "view"],
    ["tasks", "view"],
    ["capacity", "view"],
    ["meetings", "view"],
  ];

  await db.insert(schema.permissions).values([
    ...grant(adminPR.id, ADMIN_GRANTS),
    ...grant(memberPR.id, MEMBER_GRANTS),
    ...grant(viewerPR.id, VIEWER_GRANTS),
  ]);

  console.log("Assigning default permission roles…");
  const seededUsers = await db.select({ id: schema.users.id, role: schema.users.role }).from(schema.users);
  const roleToPermissionMap: Record<"admin" | "member" | "viewer", string> = {
    admin: adminPR.id,
    member: memberPR.id,
    viewer: viewerPR.id,
  };
  for (const u of seededUsers) {
    await db
      .update(schema.users)
      .set({ permissionRoleId: roleToPermissionMap[u.role as "admin" | "member" | "viewer"] })
      .where(eq(schema.users.id, u.id));
  }

  console.log("Seeding employees…");
  const TITLES_BY_DEPT: Record<string, string[]> = {
    Engineering: ["Software Engineer", "Senior Engineer", "Staff Engineer", "Engineering Manager", "Director of Engineering"],
    Product: ["Product Manager", "Senior PM", "Group PM", "VP Product"],
    Design: ["Product Designer", "Senior Designer", "Design Lead", "Head of Design"],
    Marketing: ["Marketing Specialist", "Senior Marketer", "Marketing Manager", "Director of Marketing"],
    Sales: ["Account Executive", "Senior AE", "Sales Manager", "VP Sales"],
    "Customer Success": ["CS Specialist", "Senior CS", "CS Manager"],
    "People & Culture": ["HR Generalist", "HR Manager", "Head of People"],
    Finance: ["Financial Analyst", "Senior Analyst", "Finance Manager", "CFO"],
    Operations: ["Ops Specialist", "Ops Manager", "Director of Ops"],
    Legal: ["Legal Counsel", "Senior Counsel", "General Counsel"],
  };
  const LOCATIONS = [
    "Jakarta, ID", "Singapore", "Remote — APAC", "Remote — EMEA",
    "San Francisco, CA", "New York, NY", "London, UK", "Berlin, DE",
  ];
  const EMPLOYMENT_TYPES = [
    "full_time", "full_time", "full_time", "full_time", "full_time",
    "part_time", "contract", "intern",
  ] as const;
  const STATUS_DIST = [
    "active", "active", "active", "active", "active", "active", "active",
    "on_leave", "suspended", "terminated", "onboarding", "onboarding",
  ] as const;

  const employeeRows: Array<typeof schema.employees.$inferInsert> = [];
  for (let i = 0; i < 48; i++) {
    const firstName = pick(FIRST_NAMES);
    const lastName = pick(LAST_NAMES);
    const dept = pick(allDepts);
    const role = pick(insertedRoles);
    const title = pick(TITLES_BY_DEPT[dept.name] ?? ["Specialist"]);
    const status = pick(STATUS_DIST);
    const employmentType = pick(EMPLOYMENT_TYPES);
    const daysAgo = status === "onboarding" ? rand(0, 14) : rand(7, 365 * 3);
    const hireDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const salary = Math.round((40_000 + Math.random() * 160_000) / 500) * 500;
    employeeRows.push({
      firstName,
      lastName,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${i + 1}@office.dev`,
      phone: `+1-555-${String(rand(100, 999))}-${String(rand(1000, 9999))}`,
      employeeNumber: `EMP-${String(i + 1).padStart(4, "0")}`,
      title,
      departmentId: dept.id,
      roleId: role.id,
      managerId: null,
      status,
      employmentType,
      hireDate,
      salary,
      location: pick(LOCATIONS),
      terminationDate:
        status === "terminated"
          ? new Date(Date.now() - rand(1, 180) * 24 * 60 * 60 * 1000)
          : null,
    });
  }
  const insertedEmployees = await db.insert(schema.employees).values(employeeRows).returning();

  for (let i = 5; i < insertedEmployees.length; i++) {
    const manager = insertedEmployees[rand(0, i - 1)]!;
    await db
      .update(schema.employees)
      .set({ managerId: manager.id })
      .where(sql`${schema.employees.id} = ${insertedEmployees[i]!.id}`);
  }

  const topLevelDepts = allDepts.filter((d) => !d.parentId);
  for (const dept of topLevelDepts) {
    const candidates = insertedEmployees.filter((e) => e.departmentId === dept.id);
    if (candidates.length > 0) {
      const head = candidates[0]!;
      await db
        .update(schema.departments)
        .set({ headEmployeeId: head.id })
        .where(sql`${schema.departments.id} = ${dept.id}`);
    }
  }

  // Flag 5 active employees as office drivers, mixing departments.
  const driverCandidates = insertedEmployees
    .filter((e) => e.status === "active")
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);
  for (const driver of driverCandidates) {
    await db
      .update(schema.employees)
      .set({ isDriver: true })
      .where(sql`${schema.employees.id} = ${driver.id}`);
  }

  const [counts] = await db
    .select({
      users: sql<number>`(SELECT COUNT(*) FROM users)`,
      customers: sql<number>`(SELECT COUNT(*) FROM customers)`,
      products: sql<number>`(SELECT COUNT(*) FROM products)`,
      orders: sql<number>`(SELECT COUNT(*) FROM orders)`,
      employees: sql<number>`(SELECT COUNT(*) FROM employees)`,
      departments: sql<number>`(SELECT COUNT(*) FROM departments)`,
      roles: sql<number>`(SELECT COUNT(*) FROM roles)`,
    })
    .from(sql`(SELECT 1)`);

  console.log("Seeding time-off data…");
  const year = new Date().getFullYear();
  await db.insert(schema.leaveBalances).values(
    insertedEmployees.map((e) => ({
      employeeId: e.id,
      leaveType: "annual" as const,
      year,
      quotaDays: 12,
      usedDays: 0,
    })),
  );

  const hrRole = insertedRoles.find((r) => r.isHr && r.level === 6)!;
  const hrEmployee = insertedEmployees.find((e) => e.roleId === hrRole.id) ?? insertedEmployees[0]!;

  const employeesWithManager = insertedEmployees.filter((e) => e.managerId);

  const permitStatuses: Array<typeof LEAVE_REQUEST_STATUSES[number]> = [
    "pending_manager",
    "pending_hr",
    "approved",
    "rejected",
    "cancelled",
  ];
  const permitTypes: Array<typeof PERMIT_TYPES[number]> = [
    "late_in",
    "early_out",
    "sick",
    "personal",
    "other",
  ];
  const permitRows: Array<typeof schema.permitRequests.$inferInsert> = [];
  for (let i = 0; i < 12; i++) {
    const employee = pick(employeesWithManager);
    if (!employee) continue;
    const status = permitStatuses[i % permitStatuses.length]!;
    const permitDate = new Date(Date.now() - rand(0, 30) * 24 * 60 * 60 * 1000);
    permitRows.push({
      employeeId: employee.id,
      permitDate,
      type: permitTypes[i % permitTypes.length]!,
      reason: i % 2 === 0 ? "Family appointment" : "Errand",
      startMinutes: i % 2 === 0 ? 9 * 60 + 30 : null,
      endMinutes: i % 2 === 0 ? 11 * 60 : null,
      status,
      managerDecisionBy:
        status === "pending_hr" || status === "approved" || status === "rejected"
          ? employee.managerId
          : null,
      managerDecisionAt:
        status === "pending_hr" || status === "approved" || status === "rejected"
          ? new Date(permitDate.getTime() + 2 * 60 * 60 * 1000)
          : null,
      managerComment:
        status === "pending_hr" || status === "approved"
          ? "Fine with me."
          : status === "rejected"
            ? "Please reschedule around the release."
            : null,
      hrDecisionBy:
        status === "approved" || status === "rejected" ? hrEmployee.id : null,
      hrDecisionAt:
        status === "approved" || status === "rejected"
          ? new Date(permitDate.getTime() + 5 * 60 * 60 * 1000)
          : null,
      hrComment:
        status === "approved"
          ? "Approved by HR."
          : status === "rejected"
            ? "Conflicting critical deliverable."
            : null,
    });
  }
  if (permitRows.length) await db.insert(schema.permitRequests).values(permitRows);

  const leaveRows: Array<typeof schema.leaveRequests.$inferInsert> = [];
  let firstApproved = true;
  for (let i = 0; i < 8; i++) {
    const employee = pick(employeesWithManager);
    if (!employee) continue;
    const status = permitStatuses[i % permitStatuses.length]!;
    const start = new Date(Date.now() - rand(0, 60) * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + (2 + rand(0, 4)) * 24 * 60 * 60 * 1000);
    const days = countWorkingDays(start, end);
    const willBeApproved = firstApproved && status === "approved";
    if (willBeApproved) {
      await db
        .update(schema.leaveBalances)
        .set({ usedDays: days })
        .where(
          sql`${schema.leaveBalances.employeeId} = ${employee.id} AND ${schema.leaveBalances.year} = ${year} AND ${schema.leaveBalances.leaveType} = 'annual'`,
        );
      firstApproved = false;
    }
    leaveRows.push({
      employeeId: employee.id,
      leaveType: "annual" as const,
      startDate: start,
      endDate: end,
      days,
      reason: i % 2 === 0 ? "Family vacation" : "Personal time off",
      status,
      managerDecisionBy:
        status === "pending_hr" || status === "approved" || status === "rejected"
          ? employee.managerId
          : null,
      managerDecisionAt:
        status === "pending_hr" || status === "approved" || status === "rejected"
          ? new Date(start.getTime() - 3 * 24 * 60 * 60 * 1000)
          : null,
      managerComment:
        status === "pending_hr" || status === "approved"
          ? "Sounds good."
          : status === "rejected"
            ? "Coverage gap that week."
            : null,
      hrDecisionBy:
        status === "approved" || status === "rejected" ? hrEmployee.id : null,
      hrDecisionAt:
        status === "approved" || status === "rejected"
          ? new Date(start.getTime() - 2 * 24 * 60 * 60 * 1000)
          : null,
      hrComment:
        status === "approved"
          ? "Balance looks fine."
          : status === "rejected"
            ? "Wait until after launch."
            : null,
    });
  }
  if (leaveRows.length) await db.insert(schema.leaveRequests).values(leaveRows);

  console.log("Seeding business trips…");
  const TRIP_DESTINATIONS = [
    "Jakarta, Indonesia",
    "Singapore",
    "Tokyo, Japan",
    "Bangkok, Thailand",
    "Kuala Lumpur, Malaysia",
    "Manila, Philippines",
    "Ho Chi Minh City, Vietnam",
    "Hong Kong",
    "Seoul, South Korea",
    "Sydney, Australia",
    "Berlin, Germany",
    "London, United Kingdom",
    "San Francisco, USA",
    "New York, USA",
    "Dubai, UAE",
  ];
  const TRIP_PURPOSES = [
    "Client kickoff and requirements workshop",
    "On-site engineering review with the platform team",
    "Quarterly business review with key account",
    "Conference attendance and partner meetup",
    "Recruitment and university career fair",
    "Vendor evaluation for new tooling",
    "Team offsite planning session",
    "Audit and compliance walkthrough",
    "Sales discovery and product demo",
    "Training and certification program",
  ];
  const TRIP_STATUSES = [
    "draft",
    "pending_manager",
    "pending_manager",
    "pending_hr",
    "pending_hr",
    "approved",
    "approved",
    "approved",
    "rejected",
    "cancelled",
  ] as const;
  const TRANSPORT_SEED = ["plane", "train", "car", "plane", "plane", "bus", "ship", "other"] as const;
  const ACCOMMODATION_SEED = ["hotel", "hotel", "hotel", "guesthouse", "relative", "none"] as const;
  const CURRENCIES = ["IDR", "IDR", "IDR", "USD", "SGD", "EUR", "GBP", "JPY"] as const;

  const tripRows: Array<typeof schema.businessTrips.$inferInsert> = [];
  for (let i = 0; i < 14; i++) {
    const employee = pick(employeesWithManager);
    if (!employee) continue;
    const status = TRIP_STATUSES[i % TRIP_STATUSES.length]!;
    const daysFromNow = rand(-7, 60);
    const startDate = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    const tripLengthDays = rand(1, 7);
    const endDate = new Date(startDate.getTime() + tripLengthDays * 24 * 60 * 60 * 1000);
    const estimatedBudget = Math.round((5_000_000 + Math.random() * 75_000_000) / 50_000) * 50_000;
    const cashAdvanceRequested = i % 3 === 0;
    const cashAdvanceAmount = cashAdvanceRequested
      ? Math.round((estimatedBudget * (0.3 + Math.random() * 0.4)) / 10_000) * 10_000
      : null;

    const managerDecisionAt =
      status === "pending_hr" || status === "approved" || status === "rejected"
        ? new Date(Date.now() - rand(1, 5) * 24 * 60 * 60 * 1000)
        : null;
    const managerDecisionBy =
      managerDecisionAt && employee.managerId ? employee.managerId : null;
    const managerComment =
      status === "pending_hr" || status === "approved"
        ? "Approved by direct manager."
        : status === "rejected"
          ? "Please postpone — key deliverable that week."
          : null;

    const hrDecisionAt =
      status === "approved" || status === "rejected"
        ? new Date(Date.now() - rand(0, 2) * 24 * 60 * 60 * 1000)
        : null;
    const hrDecisionBy = hrDecisionAt ? hrEmployee.id : null;
    const hrComment =
      status === "approved"
        ? "Budget within policy. Approved."
        : status === "rejected"
          ? "Travel budget already exhausted for the quarter."
          : null;

    const cancelledAt = status === "cancelled" ? new Date(Date.now() - rand(0, 3) * 24 * 60 * 60 * 1000) : null;

    tripRows.push({
      employeeId: employee.id,
      destination: pick(TRIP_DESTINATIONS),
      purpose: pick(TRIP_PURPOSES),
      startDate,
      endDate,
      estimatedBudget,
      currency: pick(CURRENCIES),
      transportType: pick(TRANSPORT_SEED),
      accommodation: pick(ACCOMMODATION_SEED),
      cashAdvanceRequested,
      cashAdvanceAmount,
      notes: i % 2 === 0 ? "Prefer morning flights. Vegetarian meals." : null,
      status,
      managerDecisionBy,
      managerDecisionAt,
      managerComment,
      hrDecisionBy,
      hrDecisionAt,
      hrComment,
      cancelledAt,
      cancellationReason: status === "cancelled" ? "Meeting moved to video conference." : null,
    });
  }
  if (tripRows.length) await db.insert(schema.businessTrips).values(tripRows);

  console.log("Seeding trainings…");
  const TRAINING_TITLES = [
    { title: "TypeScript Advanced Patterns", category: "technical" as const, location: "remote" as const, trainer: "Pat Lee" },
    { title: "Effective 1:1 Conversations", category: "leadership" as const, location: "office" as const, trainer: "Maya Chen" },
    { title: "Data Privacy & GDPR Basics", category: "compliance" as const, location: "remote" as const, trainer: "Rina Watanabe" },
    { title: "Customer Discovery Interviews", category: "soft_skills" as const, location: "office" as const, trainer: "Diego Alvarez" },
    { title: "Product Roadmapping 101", category: "product" as const, location: "offsite" as const, trainer: "Aisha Khan" },
    { title: "New Hire Onboarding — Engineering", category: "onboarding" as const, location: "office" as const, trainer: "Sam Park" },
    { title: "Inclusive Hiring Workshop", category: "leadership" as const, location: "office" as const, trainer: "Maya Chen" },
    { title: "Public Speaking for Engineers", category: "soft_skills" as const, location: "external_venue" as const, trainer: "Rina Watanabe" },
  ];
  const TRAINING_STATUS_DIST = [
    "scheduled", "scheduled", "scheduled", "scheduled", "scheduled",
    "completed", "completed",
    "in_progress",
    "draft",
    "cancelled",
  ] as const;

  const hrDecider = insertedEmployees.find((e) => {
    const r = insertedRoles.find((r) => r.id === e.roleId);
    return r?.isHr;
  }) ?? insertedEmployees[0]!;

  const trainingRows: Array<typeof schema.trainings.$inferInsert> = [];
  for (let i = 0; i < TRAINING_TITLES.length; i++) {
    const tpl = TRAINING_TITLES[i]!;
    const status = TRAINING_STATUS_DIST[i % TRAINING_STATUS_DIST.length]!;
    const daysOffset = i < 5
      ? rand(2, 30)   // upcoming
      : i < 7
        ? -rand(7, 60) // completed
        : -rand(1, 5); // in_progress
    const startAt = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
    startAt.setHours(9 + rand(0, 2), 0, 0, 0);
    const durationHours = pick([1, 1.5, 2, 4, 8]);
    const endAt = new Date(startAt.getTime() + durationHours * 60 * 60 * 1000);

    trainingRows.push({
      title: tpl.title,
      description: `A ${durationHours}-hour session on ${tpl.title.toLowerCase()}, facilitated by ${tpl.trainer}.`,
      category: tpl.category,
      startAt,
      endAt,
      location: tpl.location,
      venue: tpl.location === "office" ? "HQ — Training Room 3" : tpl.location === "external_venue" ? "Hilton Midtown" : null,
      trainerName: tpl.trainer,
      trainerEmail: `${tpl.trainer.toLowerCase().replace(/[^a-z]/g, ".")}@office.dev`,
      capacity: pick([10, 12, 15, 20, 25, 30]),
      materialsUrl: i % 2 === 0 ? `https://internal.office.dev/trainings/${i + 1}` : null,
      prerequisites: i % 3 === 0 ? "None" : "Bring a laptop",
      status,
      createdBy: hrDecider.id,
    });
  }
  const insertedTrainings = await db.insert(schema.trainings).values(trainingRows).returning();

  const enrollmentRows: Array<typeof schema.trainingEnrollments.$inferInsert> = [];
  for (let i = 0; i < insertedTrainings.length; i++) {
    const training = insertedTrainings[i]!;
    // Each training gets 3-8 enrollments
    const targetCount = 3 + (i % 6);
    const attendees = insertedEmployees
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, targetCount);

    for (let j = 0; j < attendees.length; j++) {
      const employee = attendees[j]!;
      const isHrAssigned = j < 2; // first 2 are HR-assigned
      const isUpcoming = training.status === "scheduled" || training.status === "draft";
      const statuses = isHrAssigned
        ? (training.status === "cancelled"
            ? ["cancelled" as const]
            : training.status === "completed"
              ? ["completed" as const, "completed" as const, "approved" as const]
              : ["approved" as const, "approved" as const, "pending" as const])
        : (isUpcoming
            ? (training.status === "cancelled" ? ["cancelled" as const] : ["pending" as const, "approved" as const, "waitlisted" as const])
            : ["approved" as const, "approved" as const, "completed" as const]);

      const status = pick(statuses);
      const decidedAt = status === "pending" ? null : new Date(training.startAt.getTime() - rand(1, 7) * 24 * 60 * 60 * 1000);
      const decidedBy = status === "pending" ? null : hrDecider.id;

      enrollmentRows.push({
        trainingId: training.id,
        employeeId: employee.id,
        status,
        employeeInitiated: !isHrAssigned,
        decidedAt,
        decidedBy,
        decisionNote: status === "rejected" ? "Capacity reached." : status === "waitlisted" ? "Waitlisted — capacity reached." : null,
        attendanceScore: status === "completed" ? rand(60, 100) : null,
        feedback: status === "completed" && j % 2 === 0 ? "Great session — would attend a follow-up." : null,
        cancelledAt: status === "cancelled" ? new Date(training.startAt.getTime() - rand(0, 5) * 24 * 60 * 60 * 1000) : null,
        cancellationReason: status === "cancelled" ? (isHrAssigned ? "Training cancelled by HR." : "Schedule conflict.") : null,
      });
    }
  }
  if (enrollmentRows.length) {
    await db.insert(schema.trainingEnrollments).values(enrollmentRows);
  }

  const attendanceRows: Array<typeof schema.attendanceLogs.$inferInsert> = [];
  const seenAttendance = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const employee = pick(insertedEmployees);
    const dayOffset = rand(0, 13);
    const workDate = new Date(Date.now() - dayOffset * 24 * 60 * 60 * 1000);
    workDate.setHours(0, 0, 0, 0);
    const day = workDate.getDay();
    if (day === 0 || day === 6) continue;
    const key = `${employee.id}-${workDate.getTime()}`;
    if (seenAttendance.has(key)) continue;
    seenAttendance.add(key);
    const hasClockOut = rand(0, 4) > 0;
    const clockIn = new Date(workDate);
    clockIn.setHours(8 + rand(0, 1), rand(0, 59), 0, 0);
    const clockOut = hasClockOut ? new Date(workDate) : null;
    if (clockOut) clockOut.setHours(17 + rand(0, 1), rand(0, 59), 0, 0);
    const workedMinutes =
      hasClockOut && clockOut
        ? Math.max(0, Math.round((clockOut.getTime() - clockIn.getTime()) / 60000))
        : null;
    attendanceRows.push({
      employeeId: employee.id,
      workDate,
      clockIn,
      clockOut,
      workedMinutes,
      source: "self" as const,
    });
  }
  if (attendanceRows.length) await db.insert(schema.attendanceLogs).values(attendanceRows);

  console.log("Seeding benefits…");
  const BENEFIT_PLANS_SEED: Array<typeof schema.benefitPlans.$inferInsert> = [
    {
      name: "Premier Health PPO",
      code: "HLTH-PPO-PREM",
      category: "health",
      provider: "BlueShield",
      description:
        "Comprehensive PPO health plan with broad network coverage and low deductible.",
      status: "active",
      coverageAmount: 1_000_000,
      createdBy: hrDecider.id,
    },
    {
      name: "Essential Health HMO",
      code: "HLTH-HMO-ESS",
      category: "health",
      provider: "Kaiser",
      description:
        "Cost-effective HMO plan with primary care gatekeeping. Best for routine care.",
      status: "active",
      coverageAmount: 500_000,
      createdBy: hrDecider.id,
    },
    {
      name: "BrightSmile Dental",
      code: "DNTL-BASIC",
      category: "dental",
      provider: "Delta Dental",
      description: "Preventive and basic dental coverage with orthodontics add-on.",
      status: "active",
      coverageAmount: 25_000,
      createdBy: hrDecider.id,
    },
    {
      name: "ClearSight Vision",
      code: "VSN-STD",
      category: "vision",
      provider: "VSP",
      description:
        "Annual eye exam, frames, lenses, and contact lens allowance.",
      status: "active",
      coverageAmount: 5_000,
      createdBy: hrDecider.id,
    },
    {
      name: "Group Life 2x Salary",
      code: "LIFE-2X",
      category: "life",
      provider: "MetLife",
      description:
        "Employer-paid term life insurance equal to 2x annual salary.",
      status: "active",
      coverageAmount: 1_000_000,
      createdBy: hrDecider.id,
    },
    {
      name: "Wellness Stipend",
      code: "WELL-STIP",
      category: "wellness",
      provider: "Internal",
      description:
        "Monthly stipend for gym memberships, therapy, and wellness apps.",
      status: "active",
      createdBy: hrDecider.id,
    },
  ];
  const insertedBenefitPlans = await db
    .insert(schema.benefitPlans)
    .values(BENEFIT_PLANS_SEED)
    .returning();

  // Build a deterministic tier set per plan.
  const TIER_PRESETS: Array<{
    name: string;
    monthlyPremium: number;
    employeeContributionPct: number;
  }> = [
    { name: "Employee only", monthlyPremium: 0, employeeContributionPct: 100 },
    { name: "Employee + Spouse", monthlyPremium: 0, employeeContributionPct: 100 },
    { name: "Employee + Children", monthlyPremium: 0, employeeContributionPct: 100 },
    { name: "Family", monthlyPremium: 0, employeeContributionPct: 100 },
  ];
  const PREMIUM_BY_CATEGORY: Record<
    string,
    { ee: number; esp: number; ech: number; fam: number }
  > = {
    health_ppo: { ee: 180, esp: 320, ech: 290, fam: 520 },
    health_hmo: { ee: 120, esp: 220, ech: 200, fam: 360 },
    dental: { ee: 15, esp: 32, ech: 28, fam: 55 },
    vision: { ee: 8, esp: 16, ech: 14, fam: 28 },
    life: { ee: 0, esp: 0, ech: 0, fam: 0 },
    wellness: { ee: 0, esp: 0, ech: 0, fam: 0 },
  };

  const benefitTierRows: Array<typeof schema.benefitPlanTiers.$inferInsert> = [];
  for (const plan of insertedBenefitPlans) {
    let presetKey: keyof typeof PREMIUM_BY_CATEGORY = "wellness";
    if (plan.code === "HLTH-PPO-PREM") presetKey = "health_ppo";
    else if (plan.code === "HLTH-HMO-ESS") presetKey = "health_hmo";
    else if (plan.code === "DNTL-BASIC") presetKey = "dental";
    else if (plan.code === "VSN-STD") presetKey = "vision";
    else if (plan.code === "LIFE-2X") presetKey = "life";
    const premiums = PREMIUM_BY_CATEGORY[presetKey]!;
    const tierPremiums = [premiums.ee, premiums.esp, premiums.ech, premiums.fam];
    // Wellness and life are flat; only create one tier for them.
    const tiersForPlan =
      presetKey === "wellness" || presetKey === "life"
        ? [TIER_PRESETS[0]!]
        : TIER_PRESETS;
    tiersForPlan.forEach((t, idx) => {
      benefitTierRows.push({
        planId: plan.id,
        name: t.name,
        monthlyPremium: tierPremiums[idx] ?? 0,
        currency: "IDR",
        employeeContributionPct: t.employeeContributionPct,
        sortOrder: idx,
      });
    });
  }
  const insertedTiers = await db
    .insert(schema.benefitPlanTiers)
    .values(benefitTierRows)
    .returning();

  // Build enrollment rows. 30 enrollments; first 10 get dependents.
  const benefitEnrollmentRows: Array<typeof schema.benefitEnrollments.$inferInsert> = [];
  const benefitDependentRows: Array<typeof schema.benefitDependents.$inferInsert> = [];
  const activeEmployees = insertedEmployees.filter((e) => e.status === "active");
  const usedPairs = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const employee = activeEmployees[i % activeEmployees.length]!;
    const plan = insertedBenefitPlans[i % insertedBenefitPlans.length]!;
    const planTiers = insertedTiers.filter((t) => t.planId === plan.id);
    const tier = planTiers[Math.min(i % planTiers.length, planTiers.length - 1)]!;
    const pairKey = `${employee.id}:${plan.id}`;
    if (usedPairs.has(pairKey)) {
      // fall back to a different employee
      const alt = activeEmployees[(i + 7) % activeEmployees.length]!;
      if (usedPairs.has(`${alt.id}:${plan.id}`)) continue;
      usedPairs.add(`${alt.id}:${plan.id}`);
      benefitEnrollmentRows.push({
        employeeId: alt.id,
        planId: plan.id,
        tierId: tier.id,
        status: "active",
        effectiveDate: new Date(
          Date.now() - rand(30, 540) * 24 * 60 * 60 * 1000,
        ),
        endDate: null,
        monthlyPremium: tier.monthlyPremium,
        currency: tier.currency,
        notes: null,
        decidedBy: hrDecider.id,
        decidedAt: new Date(),
        decisionNote: "Auto-enrolled by HR during onboarding.",
      });
      continue;
    }
    usedPairs.add(pairKey);
    benefitEnrollmentRows.push({
      employeeId: employee.id,
      planId: plan.id,
      tierId: tier.id,
      status: "active",
      effectiveDate: new Date(
        Date.now() - rand(30, 540) * 24 * 60 * 60 * 1000,
      ),
      endDate: null,
      monthlyPremium: tier.monthlyPremium,
      currency: tier.currency,
      notes: i % 4 === 0 ? "Re-enrolled for new plan year." : null,
      decidedBy: hrDecider.id,
      decidedAt: new Date(),
      decisionNote: "Auto-enrolled by HR during onboarding.",
    });
  }
  const insertedEnrollments = await db
    .insert(schema.benefitEnrollments)
    .values(benefitEnrollmentRows)
    .returning();

  const DEPENDENT_NAMES = [
    "Avery", "Jordan", "Casey", "Riley", "Quinn", "Avery", "Drew",
    "Reese", "Sage", "Skyler",
  ];
  for (let i = 0; i < Math.min(10, insertedEnrollments.length); i++) {
    const enrollment = insertedEnrollments[i]!;
    const numDependents = 1 + (i % 3);
    for (let j = 0; j < numDependents; j++) {
      const isSpouse = j === 0 && numDependents > 1;
      const firstName = DEPENDENT_NAMES[(i + j) % DEPENDENT_NAMES.length]!;
      const lastName = "Family";
      benefitDependentRows.push({
        enrollmentId: enrollment.id,
        fullName: `${firstName} ${lastName}`,
        relationship: isSpouse ? "spouse" : "child",
        dateOfBirth: new Date(
          Date.now() -
            (isSpouse
              ? rand(25 * 365, 55 * 365)
              : rand(2 * 365, 18 * 365)) *
              24 *
              60 *
              60 *
              1000,
        ),
        gender: pick(["male", "female"] as const),
        idNumber: null,
      });
    }
  }
  if (benefitDependentRows.length) {
    await db.insert(schema.benefitDependents).values(benefitDependentRows);
  }

  // Build claims. Mix of statuses covering the matrix approval lifecycle.
  const CLAIM_STATUS_DIST = [
    "draft",
    "pending_manager",
    "pending_manager",
    "pending_hr",
    "pending_hr",
    "approved",
    "approved",
    "rejected",
    "paid",
    "paid",
    "cancelled",
  ] as const;
  const PROVIDERS = [
    "St. Mary's Clinic",
    "Greenwood Family Dental",
    "ClearSight Optical",
    "City Pharmacy",
    "Wellness Center",
    "Apollo Hospital",
    "Northridge Medical Group",
  ];
  const DIAGNOSIS_CODES = [
    null, "J06.9", "K21.9", "M54.5", "Z00.00", "H52.4", "F32.9", null,
  ];
  const CLAIM_CATEGORY_BY_PLAN: Record<string, ClaimCategory> = {
    "HLTH-PPO-PREM": "medical",
    "HLTH-HMO-ESS": "medical",
    "DNTL-BASIC": "dental",
    "VSN-STD": "vision",
    "LIFE-2X": "other",
    "WELL-STIP": "wellness",
  };
  const planById = new Map(insertedBenefitPlans.map((p) => [p.id, p]));
  const benefitClaimRows: Array<typeof schema.benefitClaims.$inferInsert> = [];
  for (let i = 0; i < 32; i++) {
    const enrollment =
      insertedEnrollments[i % insertedEnrollments.length]!;
    const employee = insertedEmployees.find(
      (e) => e.id === enrollment.employeeId,
    )!;
    const status = CLAIM_STATUS_DIST[i % CLAIM_STATUS_DIST.length]!;
    const serviceDate = new Date(
      Date.now() - rand(1, 90) * 24 * 60 * 60 * 1000,
    );
    const plan = planById.get(enrollment.planId)!;
    const category = CLAIM_CATEGORY_BY_PLAN[plan.code] ?? "medical";
    const amount = Math.round((25 + Math.random() * 4475) / 5) * 5;
    const description = pick([
      "Routine consultation and labs",
      "Annual preventive checkup",
      "Specialist visit — follow-up",
      "Prescription medication refill",
      "Emergency room visit",
      "Dental cleaning and X-ray",
      "Vision exam and new lenses",
      "Wellness app subscription",
    ]);

    const managerDecisionAt =
      status === "pending_hr" ||
      status === "approved" ||
      status === "rejected" ||
      status === "paid"
        ? new Date(serviceDate.getTime() + 2 * 24 * 60 * 60 * 1000)
        : null;
    const managerDecisionBy =
      managerDecisionAt && employee.managerId ? employee.managerId : null;
    const managerComment =
      status === "pending_hr" || status === "approved" || status === "paid"
        ? "Looks reasonable. Approving."
        : status === "rejected"
          ? "Already covered under a different plan."
          : null;

    const hrDecisionAt =
      status === "approved" || status === "paid" || status === "rejected"
        ? new Date(serviceDate.getTime() + 4 * 24 * 60 * 60 * 1000)
        : null;
    const hrDecisionBy = hrDecisionAt ? hrDecider.id : null;
    const hrComment =
      status === "approved" || status === "paid"
        ? "Within policy. Approved."
        : status === "rejected"
          ? "Documentation missing."
          : null;

    const paidAt = status === "paid" ? new Date(serviceDate.getTime() + 6 * 24 * 60 * 60 * 1000) : null;
    const paidBy = status === "paid" ? hrDecider.id : null;
    const paymentReference =
      status === "paid"
        ? `TX-2026-${String(1000 + i).padStart(4, "0")}`
        : null;

    const cancelledAt =
      status === "cancelled"
        ? new Date(serviceDate.getTime() + 1 * 24 * 60 * 60 * 1000)
        : null;
    const cancellationReason =
      status === "cancelled" ? "Duplicate of an earlier claim." : null;

    benefitClaimRows.push({
      enrollmentId: enrollment.id,
      employeeId: employee.id,
      category,
      serviceDate,
      providerName: pick(PROVIDERS),
      diagnosisCode: pick(DIAGNOSIS_CODES),
      description,
      amount,
      currency: "IDR",
      status,
      managerDecisionBy,
      managerDecisionAt,
      managerComment,
      hrDecisionBy,
      hrDecisionAt,
      hrComment,
      paidAt,
      paidBy,
      paymentReference,
      cancelledAt,
      cancellationReason,
    });
  }
  if (benefitClaimRows.length) {
    await db.insert(schema.benefitClaims).values(benefitClaimRows);
  }

  console.log("Seeding onboarding templates and plans…");
  const onboardingTraining = insertedTrainings.find(
    (t) => t.title === "New Hire Onboarding — Engineering",
  ) ?? insertedTrainings[0]!;
  const complianceTraining = insertedTrainings.find(
    (t) => t.title === "Data Privacy & GDPR Basics",
  ) ?? null;

  const [defaultTemplate] = await db
    .insert(schema.onboardingTemplates)
    .values({
      name: "Default new hire",
      description:
        "Standard onboarding tasks for any new hire. Pair with a department-specific plan if needed.",
      departmentId: null,
      estimatedDays: 30,
      createdBy: hrDecider.id,
    })
    .returning();
  if (defaultTemplate) {
    await db.insert(schema.onboardingTemplateTasks).values([
      {
        templateId: defaultTemplate.id,
        title: "Sign employment paperwork",
        description: "Send and collect the offer letter and tax forms.",
        category: "paperwork",
        ownerRole: "hr",
        dueOffsetDays: 0,
        trainingId: null,
        orderIndex: 0,
      },
      {
        templateId: defaultTemplate.id,
        title: "Set up workstation & access",
        description: "Laptop, email, and required system accounts.",
        category: "equipment",
        ownerRole: "hr",
        dueOffsetDays: 1,
        trainingId: null,
        orderIndex: 1,
      },
      {
        templateId: defaultTemplate.id,
        title: "Welcome meeting with manager",
        description: "Discuss role expectations and first-week goals.",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 2,
        trainingId: null,
        orderIndex: 2,
      },
      {
        templateId: defaultTemplate.id,
        title: "Complete compliance training",
        description: null,
        category: "training",
        ownerRole: "employee",
        dueOffsetDays: 7,
        trainingId: complianceTraining?.id ?? null,
        orderIndex: 3,
      },
      {
        templateId: defaultTemplate.id,
        title: "30-day check-in",
        description: "Reflect on first month and adjust the plan.",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 30,
        trainingId: null,
        orderIndex: 4,
      },
    ]);
  }

  const [engTemplate] = await db
    .insert(schema.onboardingTemplates)
    .values({
      name: "Engineering — Backend hire",
      description:
        "First 30 days for a backend engineer: access, repos, on-call shadowing, and the engineering onboarding session.",
      departmentId: eng.id,
      estimatedDays: 30,
      createdBy: hrDecider.id,
    })
    .returning();
  if (engTemplate) {
    await db.insert(schema.onboardingTemplateTasks).values([
      {
        templateId: engTemplate.id,
        title: "Sign offer and IP paperwork",
        category: "paperwork",
        ownerRole: "hr",
        dueOffsetDays: 0,
        trainingId: null,
        orderIndex: 0,
      },
      {
        templateId: engTemplate.id,
        title: "Provision laptop, GitHub, and VPN",
        category: "access",
        ownerRole: "hr",
        dueOffsetDays: 1,
        trainingId: null,
        orderIndex: 1,
      },
      {
        templateId: engTemplate.id,
        title: "Pair with onboarding buddy",
        description: "First-week pairing on a starter ticket.",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 2,
        trainingId: null,
        orderIndex: 2,
      },
      {
        templateId: engTemplate.id,
        title: "Attend engineering onboarding session",
        category: "training",
        ownerRole: "employee",
        dueOffsetDays: 7,
        trainingId: onboardingTraining.id,
        orderIndex: 3,
      },
      {
        templateId: engTemplate.id,
        title: "Shadow on-call rotation",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 14,
        trainingId: null,
        orderIndex: 4,
      },
      {
        templateId: engTemplate.id,
        title: "Ship first PR end-to-end",
        category: "other",
        ownerRole: "employee",
        dueOffsetDays: 21,
        trainingId: null,
        orderIndex: 5,
      },
      {
        templateId: engTemplate.id,
        title: "30-day check-in",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 30,
        trainingId: null,
        orderIndex: 6,
      },
    ]);
  }

  const onboardingEmployees = insertedEmployees.filter(
    (e) => e.status === "onboarding",
  );
  const templatePool = [defaultTemplate, engTemplate].filter(
    (t): t is NonNullable<typeof t> => !!t,
  );
  for (let i = 0; i < onboardingEmployees.length; i++) {
    const employee = onboardingEmployees[i]!;
    const template =
      templatePool.find((t) => t.departmentId === employee.departmentId) ??
      templatePool[0]!;
    const [plan] = await db
      .insert(schema.onboardingPlans)
      .values({
        employeeId: employee.id,
        templateId: template.id,
        status: "in_progress",
        startDate: employee.hireDate,
        targetCompletionDate: new Date(
          employee.hireDate.getTime() + 30 * 86_400_000,
        ),
        assignedBy: hrDecider.id,
      })
      .returning();
    if (!plan) continue;

    const templateTasks = await db
      .select()
      .from(schema.onboardingTemplateTasks)
      .where(eq(schema.onboardingTemplateTasks.templateId, template.id))
      .orderBy(schema.onboardingTemplateTasks.orderIndex);

    for (const t of templateTasks) {
      let trainingEnrollmentId: string | null = null;
      if (t.category === "training" && t.trainingId) {
        const [enr] = await db
          .insert(schema.trainingEnrollments)
          .values({
            trainingId: t.trainingId,
            employeeId: employee.id,
            status: "approved",
            employeeInitiated: false,
            decidedAt: new Date(),
            decidedBy: hrDecider.id,
          })
          .returning();
        trainingEnrollmentId = enr?.id ?? null;
      }
      const dueDate = new Date(
        plan.startDate.getTime() + t.dueOffsetDays * 86_400_000,
      );
      const completed = i % 2 === 1 && t.orderIndex === 0;
      await db.insert(schema.onboardingPlanTasks).values({
        planId: plan.id,
        title: t.title,
        description: t.description,
        category: t.category,
        ownerRole: t.ownerRole,
        dueDate,
        orderIndex: t.orderIndex,
        trainingEnrollmentId,
        status: completed ? "completed" : "pending",
        completedAt: completed ? new Date() : null,
        completedBy: completed ? hrDecider.id : null,
      });
    }
  }


  console.log("Seeding carpool data…");
  const CAR_SEED: Array<typeof schema.cars.$inferInsert> = [
    {
      plateNumber: "B 1001 ABC",
      name: "Toyota Avanza — Pool A",
      make: "Toyota",
      model: "Avanza",
      year: 2022,
      capacity: 7,
      fuelType: "gasoline",
      status: "available",
      notes: "Primary office car for client visits.",
    },
    {
      plateNumber: "B 1002 DEF",
      name: "Honda Mobilio — Pool B",
      make: "Honda",
      model: "Mobilio",
      year: 2021,
      capacity: 7,
      fuelType: "gasoline",
      status: "available",
    },
    {
      plateNumber: "B 2001 GHI",
      name: "Toyota Innova — Exec",
      make: "Toyota",
      model: "Innova Reborn",
      year: 2023,
      capacity: 7,
      fuelType: "diesel",
      status: "available",
      notes: "Reserved for executive travel and airport transfers.",
    },
    {
      plateNumber: "B 3001 JKL",
      name: "Hyundai Ioniq 5 — EV",
      make: "Hyundai",
      model: "Ioniq 5",
      year: 2024,
      capacity: 5,
      fuelType: "electric",
      status: "available",
    },
    {
      plateNumber: "B 4001 MNO",
      name: "Suzuki Ertiga — Pool C",
      make: "Suzuki",
      model: "Ertiga",
      year: 2020,
      capacity: 7,
      fuelType: "hybrid",
      status: "maintenance",
      notes: "In for routine service until next week.",
    },
    {
      plateNumber: "B 5001 PQR",
      name: "Daihatsu Xenia — Backup",
      make: "Daihatsu",
      model: "Xenia",
      year: 2019,
      capacity: 7,
      fuelType: "gasoline",
      status: "retired",
    },
  ];
  const insertedCars = await db
    .insert(schema.cars)
    .values(CAR_SEED)
    .returning();

  // Resolve the Ops decider (first employee with an isOps role).
  const opsDecider =
    insertedEmployees.find((e) => {
      const r = insertedRoles.find((r) => r.id === e.roleId);
      return r?.isOps;
    }) ?? insertedEmployees[0]!;

  // Re-read employees from the DB to pick up in-loop updates (managerId,
  // isDriver) that aren't reflected in the in-memory insertedEmployees array.
  const refreshedEmployees = await db.select().from(schema.employees);

  // Active drivers (refresh after isDriver flag was set).
  const activeDrivers = refreshedEmployees.filter(
    (e) => e.isDriver && e.status === "active",
  );

  const employeesWithManagerRef = refreshedEmployees.filter(
    (e) => e.managerId,
  );

  const CARPOOL_PURPOSE_SEED = [
    "client_visit",
    "office_errand",
    "airport_transfer",
    "event",
    "other",
  ] as const;
  const CARPOOL_MODE_SEED = [
    "with_driver",
    "with_driver",
    "with_driver",
    "self_drive",
    "ride_hailing",
  ] as const;
  const CARPOOL_STATUSES_SEED = [
    "draft",
    "draft",
    "pending_manager",
    "pending_manager",
    "pending_manager",
    "pending_ops",
    "pending_ops",
    "pending_ops",
    "approved",
    "approved",
    "approved",
    "approved",
    "dispatched",
    "dispatched",
    "completed",
    "rejected",
    "cancelled",
  ] as const;

  const carpoolRows: Array<typeof schema.carpoolRequests.$inferInsert> = [];
  for (let i = 0; i < 18; i++) {
    const requester = pick(employeesWithManagerRef);
    if (!requester) continue;
    const status = CARPOOL_STATUSES_SEED[i % CARPOOL_STATUSES_SEED.length]!;
    const mode = CARPOOL_MODE_SEED[i % CARPOOL_MODE_SEED.length]!;
    const purpose = pick(CARPOOL_PURPOSE_SEED);
    const pickupAt = new Date(
      Date.now() + rand(-3, 30) * 24 * 60 * 60 * 1000,
    );
    pickupAt.setHours(8 + rand(0, 9), pick([0, 15, 30, 45]), 0, 0);
    const fallbackToRideHailing = i % 2 === 0;
    const estimatedRideHailingCost = fallbackToRideHailing
      ? Math.round((60_000 + Math.random() * 240_000) / 1000) * 1000
      : null;

    const driverLicenseNumber =
      mode === "self_drive"
        ? `B ${rand(1000, 9999)} ${pick(["ABC", "DEF", "GHI", "JKL", "MNO"])}`
        : null;

    const managerDecisionAt =
      status === "pending_ops" ||
      status === "approved" ||
      status === "dispatched" ||
      status === "completed" ||
      status === "rejected"
        ? new Date(pickupAt.getTime() - 2 * 24 * 60 * 60 * 1000)
        : null;
    const managerDecisionBy =
      managerDecisionAt && requester.managerId ? requester.managerId : null;
    const managerComment =
      managerDecisionAt &&
      (status === "pending_ops" ||
        status === "approved" ||
        status === "dispatched" ||
        status === "completed")
        ? "Approved by direct manager."
        : status === "rejected"
          ? "Re-route via taxi instead — too short notice."
          : null;

    const opsDecisionAt =
      status === "approved" ||
      status === "dispatched" ||
      status === "completed" ||
      status === "rejected"
        ? new Date(pickupAt.getTime() - 1 * 24 * 60 * 60 * 1000)
        : null;
    const opsDecisionBy = opsDecisionAt ? opsDecider.id : null;
    const opsComment =
      opsDecisionAt &&
      (status === "approved" ||
        status === "dispatched" ||
        status === "completed")
        ? "Car and driver confirmed."
        : status === "rejected"
          ? "No cars available in that window; please use ride-hailing."
          : null;

    const assignedCar =
      status === "dispatched" || status === "completed"
        ? insertedCars.find((c) => c.status === "available") ?? null
        : null;
    const assignedDriver =
      (status === "dispatched" || status === "completed") &&
      mode !== "self_drive"
        ? activeDrivers[rand(0, Math.max(0, activeDrivers.length - 1))] ?? null
        : null;
    const dispatchedAt =
      status === "dispatched" || status === "completed"
        ? new Date(pickupAt.getTime() - 30 * 60 * 1000)
        : null;
    const dispatchedById = dispatchedAt ? opsDecider.id : null;

    const completedAt = status === "completed" ? new Date() : null;
    const completionNotes =
      status === "completed" ? "Drop-off at 17:42, no incidents." : null;

    const cancelledAt = status === "cancelled" ? new Date() : null;
    const cancellationReason =
      status === "cancelled" ? "Trip no longer needed." : null;

    carpoolRows.push({
      requesterId: requester.id,
      purpose,
      customPurpose:
        purpose === "other" ? "Quarterly town hall offsite" : null,
      pickupLocation: pick([
        "HQ Lobby",
        "HQ Side Entrance",
        "Client Office — Jakarta",
        "Soekarno-Hatta Airport T2",
        "Sudirman Station",
        "Senopati Office",
      ]),
      dropoffLocation: pick([
        "Client Office — Jakarta",
        "HQ Main Building",
        "Soekarno-Hatta Airport T3",
        "Gambir Station",
        "Vendor Warehouse",
        "Convention Center",
      ]),
      pickupAt,
      passengerCount: rand(1, 4),
      mode,
      fallbackToRideHailing,
      estimatedRideHailingCost,
      currency: "IDR",
      driverLicenseNumber,
      notes: i % 3 === 0 ? "Please arrive 5 minutes early." : null,
      status,
      assignedCarId: assignedCar?.id ?? null,
      assignedDriverId: assignedDriver?.id ?? null,
      dispatchedAt,
      dispatchedById,
      completedAt,
      actualReturnAt: completedAt,
      completionNotes,
      managerDecisionBy,
      managerDecisionAt,
      managerComment,
      opsDecisionBy,
      opsDecisionAt,
      opsComment,
      cancelledAt,
      cancellationReason,
    });
  }
  if (carpoolRows.length) {
    await db.insert(schema.carpoolRequests).values(carpoolRows);
  }

  console.log("Seeding employee loans…");
  const LOAN_SEED: Array<{
    purpose: string;
    principalAmount: number;
    annualInterestRate: number;
    termMonths: number;
    currency: string;
    status: (typeof schema.employeeLoans.$inferInsert)["status"];
  }> = [
    {
      purpose: "Home appliance purchase",
      principalAmount: 6_000_000,
      annualInterestRate: 5,
      termMonths: 12,
      currency: "IDR",
      status: "pending_manager",
    },
    {
      purpose: "Motor vehicle purchase",
      principalAmount: 24_000_000,
      annualInterestRate: 6.5,
      termMonths: 24,
      currency: "IDR",
      status: "pending_hr",
    },
    {
      purpose: "Tuition assistance",
      principalAmount: 18_000_000,
      annualInterestRate: 0,
      termMonths: 12,
      currency: "IDR",
      status: "approved",
    },
    {
      purpose: "Emergency family medical expenses",
      principalAmount: 10_000_000,
      annualInterestRate: 4,
      termMonths: 10,
      currency: "IDR",
      status: "rejected",
    },
    {
      purpose: "Home renovation",
      principalAmount: 40_000_000,
      annualInterestRate: 6,
      termMonths: 36,
      currency: "IDR",
      status: "completed",
    },
  ];
  const loanEmployees = employeesWithManagerRef.slice(0, LOAN_SEED.length);
  const loanRows: Array<typeof schema.employeeLoans.$inferInsert> = [];
  for (let i = 0; i < LOAN_SEED.length && i < loanEmployees.length; i++) {
    const seedRow = LOAN_SEED[i]!;
    const employee = loanEmployees[i]!;
    const status = seedRow.status;
    const installmentAmount = Number(
      installment(seedRow.principalAmount, seedRow.annualInterestRate, seedRow.termMonths).toFixed(2),
    );

    const managerDecided =
      status === "pending_hr" ||
      status === "approved" ||
      status === "rejected" ||
      status === "completed";
    const hrDecided =
      status === "approved" || status === "rejected" || status === "completed";

    loanRows.push({
      employeeId: employee.id,
      purpose: seedRow.purpose,
      notes: i % 2 === 0 ? "Deducted from payroll in equal monthly installments." : null,
      principalAmount: seedRow.principalAmount,
      annualInterestRate: seedRow.annualInterestRate,
      termMonths: seedRow.termMonths,
      installmentAmount,
      disbursementDate:
        status === "approved" || status === "completed" ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) : null,
      currency: seedRow.currency,
      status,
      managerDecisionBy: managerDecided ? employee.managerId : null,
      managerDecisionAt: managerDecided ? new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) : null,
      managerComment: managerDecided && status !== "rejected" ? "Supportive of the employee's request." : managerDecided ? "Request outside approval threshold." : null,
      hrDecisionBy: hrDecided ? (insertedEmployees.find((e) => e.roleId === hrRole.id)?.id ?? insertedEmployees[0]!.id) : null,
      hrDecisionAt: hrDecided ? new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) : null,
      hrComment: hrDecided && status !== "rejected" ? "Within policy. Approved." : hrDecided ? "Policy caps exceeded." : null,
      cancelledAt: null,
      cancellationReason: null,
    });
  }
  const insertedLoans = loanRows.length
    ? await db.insert(schema.employeeLoans).values(loanRows).returning()
    : [];

  const loanPaymentRows: Array<typeof schema.loanPayments.$inferInsert> = [];
  for (const loan of insertedLoans) {
    const baseDate =
      loan.disbursementDate ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const allPaid = loan.status === "completed";
    const paidCount = allPaid ? loan.termMonths : Math.floor(loan.termMonths / 3);
    for (let n = 1; n <= loan.termMonths; n++) {
      const isPaid = n <= paidCount;
      loanPaymentRows.push({
        loanId: loan.id,
        employeeId: loan.employeeId,
        installmentNo: n,
        amount: loan.installmentAmount,
        currency: loan.currency,
        status: isPaid ? "paid" : "scheduled",
        paidAt: isPaid ? new Date(baseDate.getTime() + n * 30 * 24 * 60 * 60 * 1000) : null,
        paidBy: isPaid ? (insertedEmployees.find((e) => e.roleId === hrRole.id)?.id ?? insertedEmployees[0]!.id) : null,
        paymentReference: isPaid ? `LOAN-PAY-${loan.id.slice(0, 6).toUpperCase()}-${n}` : null,
        notes: null,
      });
    }
  }
  if (loanPaymentRows.length) await db.insert(schema.loanPayments).values(loanPaymentRows);

  console.log("Seeding projects and tasks…");
  const PROJECT_SEED: Array<{
    name: string;
    code: string;
    description: string;
    departmentKey?: string;
    status: typeof schema.PROJECT_STATUSES[number];
    priority: typeof schema.PROJECT_PRIORITIES[number];
    startOffsetDays: number;
    targetOffsetDays: number;
  }> = [
    {
      name: "Internal HR Portal Upgrade",
      code: "PRJ-HR-001",
      description: "Migrate legacy HR portal to the new module-based architecture, including new onboarding workflow, profile editing, and time-off self-service.",
      departmentKey: "People & Culture",
      status: "active",
      priority: "high",
      startOffsetDays: -20,
      targetOffsetDays: 30,
    },
    {
      name: "Q3 Logistics Routing Optimization",
      code: "PRJ-OPS-002",
      description: "Reduce average delivery time by 15% via route clustering, dynamic dispatch, and carpool reuse heuristics.",
      departmentKey: "Operations",
      status: "active",
      priority: "urgent",
      startOffsetDays: -10,
      targetOffsetDays: 45,
    },
    {
      name: "Customer Loyalty Program",
      code: "PRJ-MKT-003",
      description: "Launch a tiered loyalty program with point accrual, redemption catalogue, and partner perks.",
      departmentKey: "Marketing",
      status: "planning",
      priority: "medium",
      startOffsetDays: 5,
      targetOffsetDays: 90,
    },
    {
      name: "Mobile App Redesign",
      code: "PRJ-ENG-004",
      description: "Redesign the customer-facing mobile app to align with the new design system, with a focus on accessibility and offline support.",
      departmentKey: "Engineering",
      status: "active",
      priority: "high",
      startOffsetDays: -45,
      targetOffsetDays: 21,
    },
    {
      name: "Finance Close Automation",
      code: "PRJ-FIN-005",
      description: "Automate month-end close tasks: journal entry templating, reconciliation exports, and approval routing.",
      departmentKey: "Finance",
      status: "on_hold",
      priority: "medium",
      startOffsetDays: -2,
      targetOffsetDays: 60,
    },
    {
      name: "Annual Compliance Training Refresh",
      code: "PRJ-HR-006",
      description: "Refresh GDPR and anti-bribery training for all employees; track completion in the training module.",
      departmentKey: "People & Culture",
      status: "completed",
      priority: "low",
      startOffsetDays: -75,
      targetOffsetDays: -7,
    },
  ];

  const projectRows = PROJECT_SEED.map((p) => {
    const department = p.departmentKey
      ? allDepts.find((d) => d.name === p.departmentKey)
      : undefined;
    return {
      name: p.name,
      code: p.code,
      description: p.description,
      departmentId: department?.id ?? null,
      managerId: insertedEmployees.find((e) => e.status === "active")?.id ?? null,
      status: p.status,
      priority: p.priority,
      startDate: new Date(Date.now() + p.startOffsetDays * 24 * 60 * 60 * 1000),
      targetEndDate: new Date(Date.now() + p.targetOffsetDays * 24 * 60 * 60 * 1000),
      actualEndDate: p.status === "completed" ? new Date(Date.now() - rand(1, 5) * 24 * 60 * 60 * 1000) : null,
      budget: Math.round((50_000_000 + Math.random() * 250_000_000) / 1_000_000) * 1_000_000,
      currency: "IDR",
    };
  });
  const insertedProjects = await db.insert(schema.projects).values(projectRows).returning();

  const TASK_TITLE_LIBRARY = [
    "Define scope and success metrics",
    "Gather requirements from stakeholders",
    "Draft technical design document",
    "Set up project workspace and channels",
    "Build data model and migrations",
    "Implement core API endpoints",
    "Build UI screens and forms",
    "Wire up notifications and alerts",
    "Write unit tests for service layer",
    "Write integration tests for API",
    "Set up CI pipeline",
    "Conduct internal user testing",
    "Resolve accessibility audit findings",
    "Write user-facing documentation",
    "Plan rollout and enablement",
    "Coordinate production deployment",
    "Monitor post-launch metrics",
    "Triaging user feedback",
    "Set up dashboards and reports",
    "Review analytics and propose next steps",
  ];
  const TASK_STATUS_DIST = [
    "backlog",
    "planned",
    "planned",
    "in_progress",
    "in_progress",
    "in_progress",
    "in_review",
    "done",
    "done",
    "done",
    "blocked",
  ] as const;
  const TASK_PRIORITY_DIST = [
    "low",
    "medium",
    "medium",
    "medium",
    "high",
    "high",
    "urgent",
  ] as const;

  const taskRows: Array<typeof schema.tasks.$inferInsert> = [];
  const projectActiveEmployees = insertedEmployees.filter(
    (e) => e.status === "active",
  );
  let taskCounter = 0;

  for (const project of insertedProjects) {
    const taskCount = project.status === "completed" ? 6 : 5 + (taskCounter % 4);
    for (let i = 0; i < taskCount; i++) {
      taskCounter++;
      const assignee = pick(projectActiveEmployees);
      const status = TASK_STATUS_DIST[(taskCounter + i) % TASK_STATUS_DIST.length]!;
      const priority = TASK_PRIORITY_DIST[(taskCounter + i) % TASK_PRIORITY_DIST.length]!;
      const estimated = pick([4, 6, 8, 10, 12, 16, 20, 24, 32]);
      const loggedRatio = status === "done" ? 1 : status === "in_review" ? 0.9 : status === "in_progress" ? 0.4 + Math.random() * 0.4 : status === "planned" ? Math.random() * 0.2 : 0;
      const logged = Math.round(estimated * loggedRatio * 10) / 10;
      const dueDate = new Date(
        (project.targetEndDate ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).getTime() -
          rand(0, 14) * 24 * 60 * 60 * 1000,
      );
      const completedAt =
        status === "done" ? new Date(Date.now() - rand(0, 10) * 24 * 60 * 60 * 1000) : null;
      taskRows.push({
        projectId: project.id,
        taskNumber: `${project.code}-T${String(taskCounter).padStart(3, "0")}`,
        title: TASK_TITLE_LIBRARY[(taskCounter + i) % TASK_TITLE_LIBRARY.length]!,
        description: `${project.name} — subtask ${i + 1}.`,
        assigneeId: assignee?.id ?? null,
        creatorId: project.managerId,
        status,
        priority,
        estimatedHours: estimated,
        loggedHours: logged,
        startDate: project.startDate,
        dueDate,
        completedAt,
        orderIndex: i,
        tags: pick([
          ["frontend"],
          ["backend"],
          ["infra"],
          ["docs"],
          ["qa"],
          ["design"],
        ] as const),
      });
    }
  }
  if (taskRows.length) {
    const insertedTasks = await db.insert(schema.tasks).values(taskRows).returning();
    const tasksByIdx = new Map<number, typeof insertedTasks[number]>();
    insertedTasks.forEach((t, idx) => tasksByIdx.set(idx, t));

    console.log("Seeding task time logs…");
    const timeLogRows: Array<typeof schema.taskTimeLogs.$inferInsert> = [];
    insertedTasks.forEach((task) => {
      if (!task.assigneeId) return;
      if (
        task.status === "backlog" ||
        task.status === "planned" ||
        task.status === "cancelled"
      ) {
        return;
      }
      const logCount =
        task.status === "done"
          ? 5
          : task.status === "in_review"
            ? 4
            : task.status === "in_progress"
              ? 3
              : 1;
      let remaining = task.loggedHours ?? 0;
      for (let i = 0; i < logCount && remaining > 0; i++) {
        const hours =
          i === logCount - 1
            ? Math.round(remaining * 10) / 10
            : Math.round((remaining / (logCount - i)) * 10) / 10;
        remaining = Math.max(0, remaining - hours);
        timeLogRows.push({
          taskId: task.id,
          employeeId: task.assigneeId,
          hours,
          workDate: new Date(
            Date.now() -
              (logCount - i) * 24 * 60 * 60 * 1000 -
              rand(0, 6) * 60 * 60 * 1000,
          ),
          note: i === logCount - 1 ? "Final implementation push." : "Working session.",
        });
      }
    });
    void tasksByIdx;
    if (timeLogRows.length) {
      const chunkSize = 50;
      for (let i = 0; i < timeLogRows.length; i += chunkSize) {
        await db
          .insert(schema.taskTimeLogs)
          .values(timeLogRows.slice(i, i + chunkSize));
      }
    }
    console.log(
      `Seeded ${counts?.users} users, ${counts?.customers} customers, ${counts?.products} products, ${counts?.orders} orders, ${counts?.employees} employees, ${counts?.departments} departments, ${counts?.roles} roles, ${permitRows.length} permits, ${leaveRows.length} leaves, ${tripRows.length} business trips, ${insertedTrainings.length} trainings, ${benefitEnrollmentRows.length} enrollments, ${attendanceRows.length} attendance rows, ${insertedBenefitPlans.length} benefit plans, ${benefitTierRows.length} benefit tiers, ${insertedEnrollments.length} enrollments, ${benefitDependentRows.length} dependents, ${benefitClaimRows.length} claims, ${insertedCars.length} cars, ${carpoolRows.length} carpool requests, ${loanRows.length} loans, ${loanPaymentRows.length} loan payments, ${insertedProjects.length} projects, ${taskRows.length} tasks, ${timeLogRows.length} time logs.`,
    );
  } else {
    console.log(
      `Seeded ${counts?.users} users, ${counts?.customers} customers, ${counts?.products} products, ${counts?.orders} orders, ${counts?.employees} employees, ${counts?.departments} departments, ${counts?.roles} roles, ${permitRows.length} permits, ${leaveRows.length} leaves, ${tripRows.length} business trips, ${insertedTrainings.length} trainings, ${benefitEnrollmentRows.length} enrollments, ${attendanceRows.length} attendance rows, ${insertedBenefitPlans.length} benefit plans, ${benefitTierRows.length} benefit tiers, ${insertedEnrollments.length} enrollments, ${benefitDependentRows.length} dependents, ${benefitClaimRows.length} claims, ${insertedCars.length} cars, ${carpoolRows.length} carpool requests, ${loanRows.length} loans, ${loanPaymentRows.length} loan payments, ${insertedProjects.length} projects, 0 tasks.`,
    );
  }
  process.exit(0);
}

function installment(
  principal: number,
  annualInterestRate: number,
  termMonths: number,
): number {
  if (termMonths <= 0) return 0;
  const monthlyRate = annualInterestRate / 100 / 12;
  if (monthlyRate === 0) return principal / termMonths;
  const factor = Math.pow(1 + monthlyRate, termMonths);
  return (principal * monthlyRate * factor) / (factor - 1);
}

function countWorkingDays(start: Date, end: Date): number {
  const s = new Date(start);
  s.setHours(0, 0, 0, 0);
  const e = new Date(end);
  e.setHours(0, 0, 0, 0);
  let count = 0;
  for (let d = new Date(s); d.getTime() <= e.getTime(); d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return Math.max(1, count);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
