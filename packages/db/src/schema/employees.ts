import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { users } from "./users";
import { departments } from "./departments";
import { roles } from "./roles";
import { onboardingPlans } from "./onboarding_plans";

export const employees = sqliteTable(
  "employees",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id").references(
      (): AnySQLiteColumn => users.id,
      { onDelete: "set null" },
    ),

    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull().unique(),
    phone: text("phone"),
    avatarUrl: text("avatar_url"),

    employeeNumber: text("employee_number").notNull().unique(),
    title: text("title").notNull(),
    departmentId: text("department_id").notNull(),
    roleId: text("role_id").notNull(),
    managerId: text("manager_id"),

    status: text("status", {
      enum: ["active", "onboarding", "on_leave", "suspended", "terminated"],
    })
      .notNull()
      .default("active"),
    employmentType: text("employment_type", {
      enum: ["full_time", "part_time", "contract", "intern"],
    })
      .notNull()
      .default("full_time"),
    isDriver: integer("is_driver", { mode: "boolean" })
      .notNull()
      .default(false),

    hireDate: integer("hire_date", { mode: "timestamp" }).notNull(),
    terminationDate: integer("termination_date", { mode: "timestamp" }),

    salary: real("salary"),
    location: text("location"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    emailIdx: index("employees_email_idx").on(t.email),
    empNumIdx: index("employees_employee_number_idx").on(t.employeeNumber),
    statusIdx: index("employees_status_idx").on(t.status),
    departmentIdx: index("employees_department_idx").on(t.departmentId),
    roleIdx: index("employees_role_idx").on(t.roleId),
    managerIdx: index("employees_manager_idx").on(t.managerId),
    uniqueUserIdx: uniqueIndex("employees_user_id_unique")
      .on(t.userId)
      .where(sql`${t.userId} IS NOT NULL`),
  }),
);

export const employeesRelations = relations(employees, ({ one, many }) => ({
  user: one(users, {
    fields: [employees.userId],
    references: [users.id],
  }),
  department: one(departments, {
    fields: [employees.departmentId],
    references: [departments.id],
  }),
  role: one(roles, {
    fields: [employees.roleId],
    references: [roles.id],
  }),
  manager: one(employees, {
    fields: [employees.managerId],
    references: [employees.id],
    relationName: "employee_manager",
  }),
  directReports: many(employees, { relationName: "employee_manager" }),
  onboardingPlan: one(onboardingPlans, {
    fields: [employees.id],
    references: [onboardingPlans.employeeId],
  }),
}));

export type Employee = typeof employees.$inferSelect;
export type NewEmployee = typeof employees.$inferInsert;
