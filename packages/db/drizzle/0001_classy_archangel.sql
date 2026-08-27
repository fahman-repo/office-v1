CREATE TABLE `training_enrollments` (
	`id` text PRIMARY KEY NOT NULL,
	`training_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`employee_initiated` integer DEFAULT false NOT NULL,
	`requested_at` integer DEFAULT (unixepoch()) NOT NULL,
	`decided_at` integer,
	`decided_by` text,
	`decision_note` text,
	`attendance_score` real,
	`feedback` text,
	`cancelled_at` integer,
	`cancellation_reason` text,
	FOREIGN KEY (`training_id`) REFERENCES `trainings`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`decided_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `training_enrollments_training_idx` ON `training_enrollments` (`training_id`);--> statement-breakpoint
CREATE INDEX `training_enrollments_employee_idx` ON `training_enrollments` (`employee_id`);--> statement-breakpoint
CREATE INDEX `training_enrollments_status_idx` ON `training_enrollments` (`status`);--> statement-breakpoint
CREATE INDEX `training_enrollments_uniq` ON `training_enrollments` (`training_id`,`employee_id`);--> statement-breakpoint
CREATE TABLE `trainings` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`category` text DEFAULT 'other' NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	`location` text DEFAULT 'office' NOT NULL,
	`venue` text,
	`trainer_name` text NOT NULL,
	`trainer_email` text,
	`capacity` integer,
	`materials_url` text,
	`prerequisites` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `trainings_status_idx` ON `trainings` (`status`);--> statement-breakpoint
CREATE INDEX `trainings_start_at_idx` ON `trainings` (`start_at`);--> statement-breakpoint
CREATE INDEX `trainings_category_idx` ON `trainings` (`category`);--> statement-breakpoint
CREATE TABLE `benefit_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`enrollment_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`category` text DEFAULT 'medical' NOT NULL,
	`service_date` integer NOT NULL,
	`provider_name` text NOT NULL,
	`diagnosis_code` text,
	`description` text,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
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
CREATE INDEX `benefit_claims_employee_idx` ON `benefit_claims` (`employee_id`);--> statement-breakpoint
CREATE INDEX `benefit_claims_enrollment_idx` ON `benefit_claims` (`enrollment_id`);--> statement-breakpoint
CREATE INDEX `benefit_claims_status_idx` ON `benefit_claims` (`status`);--> statement-breakpoint
CREATE INDEX `benefit_claims_service_date_idx` ON `benefit_claims` (`service_date`);--> statement-breakpoint
CREATE INDEX `benefit_claims_created_idx` ON `benefit_claims` (`created_at`);--> statement-breakpoint
CREATE INDEX `benefit_claims_manager_idx` ON `benefit_claims` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `benefit_claims_hr_idx` ON `benefit_claims` (`hr_decision_by`);--> statement-breakpoint
CREATE INDEX `benefit_claims_paid_by_idx` ON `benefit_claims` (`paid_by`);--> statement-breakpoint
CREATE TABLE `benefit_dependents` (
	`id` text PRIMARY KEY NOT NULL,
	`enrollment_id` text NOT NULL,
	`full_name` text NOT NULL,
	`relationship` text NOT NULL,
	`date_of_birth` integer,
	`gender` text,
	`id_number` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`enrollment_id`) REFERENCES `benefit_enrollments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `benefit_dependents_enrollment_idx` ON `benefit_dependents` (`enrollment_id`);--> statement-breakpoint
CREATE TABLE `benefit_enrollments` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`tier_id` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`effective_date` integer NOT NULL,
	`end_date` integer,
	`monthly_premium` real DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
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
CREATE INDEX `benefit_enrollments_employee_idx` ON `benefit_enrollments` (`employee_id`);--> statement-breakpoint
CREATE INDEX `benefit_enrollments_plan_idx` ON `benefit_enrollments` (`plan_id`);--> statement-breakpoint
CREATE INDEX `benefit_enrollments_status_idx` ON `benefit_enrollments` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `benefit_enrollments_emp_plan_uq` ON `benefit_enrollments` (`employee_id`,`plan_id`);--> statement-breakpoint
CREATE TABLE `benefit_plan_tiers` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`name` text NOT NULL,
	`monthly_premium` real DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
	`employee_contribution_pct` real DEFAULT 100 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `benefit_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `benefit_plan_tiers_plan_idx` ON `benefit_plan_tiers` (`plan_id`);--> statement-breakpoint
CREATE TABLE `benefit_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`code` text NOT NULL,
	`category` text DEFAULT 'other' NOT NULL,
	`description` text,
	`provider` text,
	`status` text DEFAULT 'active' NOT NULL,
	`coverage_amount` real,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `benefit_plans_code_unique` ON `benefit_plans` (`code`);--> statement-breakpoint
CREATE INDEX `benefit_plans_code_idx` ON `benefit_plans` (`code`);--> statement-breakpoint
CREATE INDEX `benefit_plans_category_idx` ON `benefit_plans` (`category`);--> statement-breakpoint
CREATE INDEX `benefit_plans_status_idx` ON `benefit_plans` (`status`);--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `password_resets_user_idx` ON `password_resets` (`user_id`);--> statement-breakpoint
ALTER TABLE `users` ADD `updated_at` integer DEFAULT (unixepoch()) NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `password_hash` text;--> statement-breakpoint
ALTER TABLE `users` ADD `must_reset_password` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `email_verified` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `last_login_at` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `failed_login_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `locked_until` integer;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_employees` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`avatar_url` text,
	`employee_number` text NOT NULL,
	`title` text NOT NULL,
	`department_id` text NOT NULL,
	`role_id` text NOT NULL,
	`manager_id` text,
	`status` text DEFAULT 'active' NOT NULL,
	`employment_type` text DEFAULT 'full_time' NOT NULL,
	`hire_date` integer NOT NULL,
	`termination_date` integer,
	`salary` real,
	`location` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_employees`("id", "user_id", "first_name", "last_name", "email", "phone", "avatar_url", "employee_number", "title", "department_id", "role_id", "manager_id", "status", "employment_type", "hire_date", "termination_date", "salary", "location", "created_at", "updated_at") SELECT "id", "user_id", "first_name", "last_name", "email", "phone", "avatar_url", "employee_number", "title", "department_id", "role_id", "manager_id", "status", "employment_type", "hire_date", "termination_date", "salary", "location", "created_at", "updated_at" FROM `employees`;--> statement-breakpoint
DROP TABLE `employees`;--> statement-breakpoint
ALTER TABLE `__new_employees` RENAME TO `employees`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `employees_email_unique` ON `employees` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_employee_number_unique` ON `employees` (`employee_number`);--> statement-breakpoint
CREATE INDEX `employees_email_idx` ON `employees` (`email`);--> statement-breakpoint
CREATE INDEX `employees_employee_number_idx` ON `employees` (`employee_number`);--> statement-breakpoint
CREATE INDEX `employees_status_idx` ON `employees` (`status`);--> statement-breakpoint
CREATE INDEX `employees_department_idx` ON `employees` (`department_id`);--> statement-breakpoint
CREATE INDEX `employees_role_idx` ON `employees` (`role_id`);--> statement-breakpoint
CREATE INDEX `employees_manager_idx` ON `employees` (`manager_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_user_id_unique` ON `employees` (`user_id`) WHERE "employees"."user_id" IS NOT NULL;