PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_business_trips` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`destination` text NOT NULL,
	`purpose` text NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer NOT NULL,
	`estimated_budget` real NOT NULL,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`transport_type` text NOT NULL,
	`accommodation` text NOT NULL,
	`cash_advance_requested` integer DEFAULT false NOT NULL,
	`cash_advance_amount` real,
	`notes` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`manager_decision_by` text,
	`manager_decision_at` integer,
	`manager_comment` text,
	`hr_decision_by` text,
	`hr_decision_at` integer,
	`hr_comment` text,
	`cancelled_at` integer,
	`cancellation_reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`manager_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`hr_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_business_trips`("id", "employee_id", "destination", "purpose", "start_date", "end_date", "estimated_budget", "currency", "transport_type", "accommodation", "cash_advance_requested", "cash_advance_amount", "notes", "status", "manager_decision_by", "manager_decision_at", "manager_comment", "hr_decision_by", "hr_decision_at", "hr_comment", "cancelled_at", "cancellation_reason", "created_at", "updated_at") SELECT "id", "employee_id", "destination", "purpose", "start_date", "end_date", "estimated_budget", "currency", "transport_type", "accommodation", "cash_advance_requested", "cash_advance_amount", "notes", "status", "manager_decision_by", "manager_decision_at", "manager_comment", "hr_decision_by", "hr_decision_at", "hr_comment", "cancelled_at", "cancellation_reason", "created_at", "updated_at" FROM `business_trips`;--> statement-breakpoint
DROP TABLE `business_trips`;--> statement-breakpoint
ALTER TABLE `__new_business_trips` RENAME TO `business_trips`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `business_trips_employee_idx` ON `business_trips` (`employee_id`);--> statement-breakpoint
CREATE INDEX `business_trips_status_idx` ON `business_trips` (`status`);--> statement-breakpoint
CREATE INDEX `business_trips_start_date_idx` ON `business_trips` (`start_date`);--> statement-breakpoint
CREATE INDEX `business_trips_created_idx` ON `business_trips` (`created_at`);--> statement-breakpoint
CREATE INDEX `business_trips_manager_idx` ON `business_trips` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `business_trips_hr_idx` ON `business_trips` (`hr_decision_by`);--> statement-breakpoint
CREATE TABLE `__new_benefit_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`enrollment_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`category` text DEFAULT 'medical' NOT NULL,
	`service_date` integer NOT NULL,
	`provider_name` text NOT NULL,
	`diagnosis_code` text,
	`description` text,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`manager_decision_by` text,
	`manager_decision_at` integer,
	`manager_comment` text,
	`hr_decision_by` text,
	`hr_decision_at` integer,
	`hr_comment` text,
	`paid_at` integer,
	`paid_by` text,
	`payment_reference` text,
	`cancelled_at` integer,
	`cancellation_reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`enrollment_id`) REFERENCES `benefit_enrollments`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`manager_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`hr_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`paid_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_benefit_claims`("id", "enrollment_id", "employee_id", "category", "service_date", "provider_name", "diagnosis_code", "description", "amount", "currency", "status", "manager_decision_by", "manager_decision_at", "manager_comment", "hr_decision_by", "hr_decision_at", "hr_comment", "paid_at", "paid_by", "payment_reference", "cancelled_at", "cancellation_reason", "created_at", "updated_at") SELECT "id", "enrollment_id", "employee_id", "category", "service_date", "provider_name", "diagnosis_code", "description", "amount", "currency", "status", "manager_decision_by", "manager_decision_at", "manager_comment", "hr_decision_by", "hr_decision_at", "hr_comment", "paid_at", "paid_by", "payment_reference", "cancelled_at", "cancellation_reason", "created_at", "updated_at" FROM `benefit_claims`;--> statement-breakpoint
DROP TABLE `benefit_claims`;--> statement-breakpoint
ALTER TABLE `__new_benefit_claims` RENAME TO `benefit_claims`;--> statement-breakpoint
CREATE INDEX `benefit_claims_employee_idx` ON `benefit_claims` (`employee_id`);--> statement-breakpoint
CREATE INDEX `benefit_claims_enrollment_idx` ON `benefit_claims` (`enrollment_id`);--> statement-breakpoint
CREATE INDEX `benefit_claims_status_idx` ON `benefit_claims` (`status`);--> statement-breakpoint
CREATE INDEX `benefit_claims_service_date_idx` ON `benefit_claims` (`service_date`);--> statement-breakpoint
CREATE INDEX `benefit_claims_created_idx` ON `benefit_claims` (`created_at`);--> statement-breakpoint
CREATE INDEX `benefit_claims_manager_idx` ON `benefit_claims` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `benefit_claims_hr_idx` ON `benefit_claims` (`hr_decision_by`);--> statement-breakpoint
CREATE INDEX `benefit_claims_paid_by_idx` ON `benefit_claims` (`paid_by`);--> statement-breakpoint
CREATE TABLE `__new_benefit_enrollments` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`tier_id` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`effective_date` integer NOT NULL,
	`end_date` integer,
	`monthly_premium` real DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`notes` text,
	`decided_by` text,
	`decided_at` integer,
	`decision_note` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `benefit_plans`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`tier_id`) REFERENCES `benefit_plan_tiers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`decided_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_benefit_enrollments`("id", "employee_id", "plan_id", "tier_id", "status", "effective_date", "end_date", "monthly_premium", "currency", "notes", "decided_by", "decided_at", "decision_note", "created_at", "updated_at") SELECT "id", "employee_id", "plan_id", "tier_id", "status", "effective_date", "end_date", "monthly_premium", "currency", "notes", "decided_by", "decided_at", "decision_note", "created_at", "updated_at" FROM `benefit_enrollments`;--> statement-breakpoint
DROP TABLE `benefit_enrollments`;--> statement-breakpoint
ALTER TABLE `__new_benefit_enrollments` RENAME TO `benefit_enrollments`;--> statement-breakpoint
CREATE INDEX `benefit_enrollments_employee_idx` ON `benefit_enrollments` (`employee_id`);--> statement-breakpoint
CREATE INDEX `benefit_enrollments_plan_idx` ON `benefit_enrollments` (`plan_id`);--> statement-breakpoint
CREATE INDEX `benefit_enrollments_status_idx` ON `benefit_enrollments` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `benefit_enrollments_emp_plan_uq` ON `benefit_enrollments` (`employee_id`,`plan_id`);--> statement-breakpoint
CREATE TABLE `__new_benefit_plan_tiers` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`name` text NOT NULL,
	`monthly_premium` real DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`employee_contribution_pct` real DEFAULT 100 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `benefit_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_benefit_plan_tiers`("id", "plan_id", "name", "monthly_premium", "currency", "employee_contribution_pct", "sort_order", "created_at", "updated_at") SELECT "id", "plan_id", "name", "monthly_premium", "currency", "employee_contribution_pct", "sort_order", "created_at", "updated_at" FROM `benefit_plan_tiers`;--> statement-breakpoint
DROP TABLE `benefit_plan_tiers`;--> statement-breakpoint
ALTER TABLE `__new_benefit_plan_tiers` RENAME TO `benefit_plan_tiers`;--> statement-breakpoint
CREATE INDEX `benefit_plan_tiers_plan_idx` ON `benefit_plan_tiers` (`plan_id`);--> statement-breakpoint
CREATE TABLE `__new_employee_loans` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`purpose` text NOT NULL,
	`notes` text,
	`principal_amount` real NOT NULL,
	`annual_interest_rate` real DEFAULT 0 NOT NULL,
	`term_months` integer NOT NULL,
	`installment_amount` real DEFAULT 0 NOT NULL,
	`disbursement_date` integer,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`status` text DEFAULT 'pending_manager' NOT NULL,
	`manager_decision_by` text,
	`manager_decision_at` integer,
	`manager_comment` text,
	`hr_decision_by` text,
	`hr_decision_at` integer,
	`hr_comment` text,
	`cancelled_at` integer,
	`cancellation_reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`manager_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`hr_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_employee_loans`("id", "employee_id", "purpose", "notes", "principal_amount", "annual_interest_rate", "term_months", "installment_amount", "disbursement_date", "currency", "status", "manager_decision_by", "manager_decision_at", "manager_comment", "hr_decision_by", "hr_decision_at", "hr_comment", "cancelled_at", "cancellation_reason", "created_at", "updated_at") SELECT "id", "employee_id", "purpose", "notes", "principal_amount", "annual_interest_rate", "term_months", "installment_amount", "disbursement_date", "currency", "status", "manager_decision_by", "manager_decision_at", "manager_comment", "hr_decision_by", "hr_decision_at", "hr_comment", "cancelled_at", "cancellation_reason", "created_at", "updated_at" FROM `employee_loans`;--> statement-breakpoint
DROP TABLE `employee_loans`;--> statement-breakpoint
ALTER TABLE `__new_employee_loans` RENAME TO `employee_loans`;--> statement-breakpoint
CREATE INDEX `employee_loans_employee_idx` ON `employee_loans` (`employee_id`);--> statement-breakpoint
CREATE INDEX `employee_loans_status_idx` ON `employee_loans` (`status`);--> statement-breakpoint
CREATE INDEX `employee_loans_created_idx` ON `employee_loans` (`created_at`);--> statement-breakpoint
CREATE INDEX `employee_loans_manager_idx` ON `employee_loans` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `employee_loans_hr_idx` ON `employee_loans` (`hr_decision_by`);--> statement-breakpoint
CREATE TABLE `__new_loan_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`loan_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`installment_no` integer NOT NULL,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`paid_at` integer,
	`paid_by` text,
	`payment_reference` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`loan_id`) REFERENCES `employee_loans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`paid_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_loan_payments`("id", "loan_id", "employee_id", "installment_no", "amount", "currency", "status", "paid_at", "paid_by", "payment_reference", "notes", "created_at", "updated_at") SELECT "id", "loan_id", "employee_id", "installment_no", "amount", "currency", "status", "paid_at", "paid_by", "payment_reference", "notes", "created_at", "updated_at" FROM `loan_payments`;--> statement-breakpoint
DROP TABLE `loan_payments`;--> statement-breakpoint
ALTER TABLE `__new_loan_payments` RENAME TO `loan_payments`;--> statement-breakpoint
CREATE INDEX `loan_payments_loan_idx` ON `loan_payments` (`loan_id`);--> statement-breakpoint
CREATE INDEX `loan_payments_employee_idx` ON `loan_payments` (`employee_id`);--> statement-breakpoint
CREATE INDEX `loan_payments_status_idx` ON `loan_payments` (`status`);--> statement-breakpoint
CREATE INDEX `loan_payments_paid_by_idx` ON `loan_payments` (`paid_by`);--> statement-breakpoint
CREATE UNIQUE INDEX `loan_payments_loan_installment_uq` ON `loan_payments` (`loan_id`,`installment_no`);