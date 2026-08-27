CREATE TABLE `employee_loans` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`purpose` text NOT NULL,
	`notes` text,
	`principal_amount` real NOT NULL,
	`annual_interest_rate` real DEFAULT 0 NOT NULL,
	`term_months` integer NOT NULL,
	`installment_amount` real DEFAULT 0 NOT NULL,
	`disbursement_date` integer,
	`currency` text DEFAULT 'USD' NOT NULL,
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
CREATE INDEX `employee_loans_employee_idx` ON `employee_loans` (`employee_id`);--> statement-breakpoint
CREATE INDEX `employee_loans_status_idx` ON `employee_loans` (`status`);--> statement-breakpoint
CREATE INDEX `employee_loans_created_idx` ON `employee_loans` (`created_at`);--> statement-breakpoint
CREATE INDEX `employee_loans_manager_idx` ON `employee_loans` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `employee_loans_hr_idx` ON `employee_loans` (`hr_decision_by`);--> statement-breakpoint
CREATE TABLE `loan_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`loan_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`installment_no` integer NOT NULL,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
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
CREATE INDEX `loan_payments_loan_idx` ON `loan_payments` (`loan_id`);--> statement-breakpoint
CREATE INDEX `loan_payments_employee_idx` ON `loan_payments` (`employee_id`);--> statement-breakpoint
CREATE INDEX `loan_payments_status_idx` ON `loan_payments` (`status`);--> statement-breakpoint
CREATE INDEX `loan_payments_paid_by_idx` ON `loan_payments` (`paid_by`);--> statement-breakpoint
CREATE UNIQUE INDEX `loan_payments_loan_installment_uq` ON `loan_payments` (`loan_id`,`installment_no`);--> statement-breakpoint
CREATE TABLE `onboarding_template_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`category` text DEFAULT 'other' NOT NULL,
	`owner_role` text DEFAULT 'hr' NOT NULL,
	`due_offset_days` integer DEFAULT 0 NOT NULL,
	`training_id` text,
	`order_index` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `onboarding_templates`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`training_id`) REFERENCES `trainings`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `onboarding_template_tasks_template_idx` ON `onboarding_template_tasks` (`template_id`);--> statement-breakpoint
CREATE INDEX `onboarding_template_tasks_order_idx` ON `onboarding_template_tasks` (`template_id`,`order_index`);--> statement-breakpoint
CREATE TABLE `onboarding_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`department_id` text,
	`estimated_days` integer,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `onboarding_templates_name_unique` ON `onboarding_templates` (`name`);--> statement-breakpoint
CREATE INDEX `onboarding_templates_department_idx` ON `onboarding_templates` (`department_id`);--> statement-breakpoint
CREATE TABLE `onboarding_plan_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`category` text DEFAULT 'other' NOT NULL,
	`owner_role` text DEFAULT 'hr' NOT NULL,
	`due_date` integer,
	`status` text DEFAULT 'pending' NOT NULL,
	`completed_at` integer,
	`completed_by` text,
	`note` text,
	`order_index` integer NOT NULL,
	`training_enrollment_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `onboarding_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`training_enrollment_id`) REFERENCES `training_enrollments`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `onboarding_plan_tasks_plan_idx` ON `onboarding_plan_tasks` (`plan_id`);--> statement-breakpoint
CREATE INDEX `onboarding_plan_tasks_order_idx` ON `onboarding_plan_tasks` (`plan_id`,`order_index`);--> statement-breakpoint
CREATE INDEX `onboarding_plan_tasks_status_idx` ON `onboarding_plan_tasks` (`status`);--> statement-breakpoint
CREATE TABLE `onboarding_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`template_id` text,
	`status` text DEFAULT 'not_started' NOT NULL,
	`start_date` integer NOT NULL,
	`target_completion_date` integer,
	`completed_at` integer,
	`assigned_by` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`template_id`) REFERENCES `onboarding_templates`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `onboarding_plans_employee_idx` ON `onboarding_plans` (`employee_id`);--> statement-breakpoint
CREATE INDEX `onboarding_plans_status_idx` ON `onboarding_plans` (`status`);--> statement-breakpoint
CREATE INDEX `onboarding_plans_template_idx` ON `onboarding_plans` (`template_id`);--> statement-breakpoint
CREATE TABLE `cars` (
	`id` text PRIMARY KEY NOT NULL,
	`plate_number` text NOT NULL,
	`name` text NOT NULL,
	`make` text,
	`model` text,
	`year` integer,
	`capacity` integer DEFAULT 4 NOT NULL,
	`fuel_type` text DEFAULT 'gasoline' NOT NULL,
	`status` text DEFAULT 'available' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cars_plate_number_unique` ON `cars` (`plate_number`);--> statement-breakpoint
CREATE INDEX `cars_plate_idx` ON `cars` (`plate_number`);--> statement-breakpoint
CREATE INDEX `cars_status_idx` ON `cars` (`status`);--> statement-breakpoint
CREATE TABLE `carpool_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`requester_id` text NOT NULL,
	`purpose` text NOT NULL,
	`custom_purpose` text,
	`pickup_location` text NOT NULL,
	`dropoff_location` text NOT NULL,
	`pickup_at` integer NOT NULL,
	`passenger_count` integer DEFAULT 1 NOT NULL,
	`mode` text DEFAULT 'with_driver' NOT NULL,
	`fallback_to_ride_hailing` integer DEFAULT false NOT NULL,
	`estimated_ride_hailing_cost` real,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`driver_license_number` text,
	`notes` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`assigned_car_id` text,
	`assigned_driver_id` text,
	`dispatched_at` integer,
	`dispatched_by_id` text,
	`completed_at` integer,
	`actual_return_at` integer,
	`completion_notes` text,
	`manager_decision_by` text,
	`manager_decision_at` integer,
	`manager_comment` text,
	`ops_decision_by` text,
	`ops_decision_at` integer,
	`ops_comment` text,
	`cancelled_at` integer,
	`cancellation_reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`requester_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`assigned_car_id`) REFERENCES `cars`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`assigned_driver_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`dispatched_by_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`manager_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`ops_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `carpool_requests_requester_idx` ON `carpool_requests` (`requester_id`);--> statement-breakpoint
CREATE INDEX `carpool_requests_status_idx` ON `carpool_requests` (`status`);--> statement-breakpoint
CREATE INDEX `carpool_requests_pickup_at_idx` ON `carpool_requests` (`pickup_at`);--> statement-breakpoint
CREATE INDEX `carpool_requests_manager_idx` ON `carpool_requests` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `carpool_requests_ops_idx` ON `carpool_requests` (`ops_decision_by`);--> statement-breakpoint
CREATE INDEX `carpool_requests_assigned_car_idx` ON `carpool_requests` (`assigned_car_id`);--> statement-breakpoint
CREATE INDEX `carpool_requests_assigned_driver_idx` ON `carpool_requests` (`assigned_driver_id`);--> statement-breakpoint
CREATE INDEX `carpool_requests_created_idx` ON `carpool_requests` (`created_at`);--> statement-breakpoint
ALTER TABLE `employees` ADD `is_driver` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `roles` ADD `is_ops` integer DEFAULT false NOT NULL;