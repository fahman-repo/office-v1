CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`avatar_url` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`company` text,
	`phone` text,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customers_email_unique` ON `customers` (`email`);--> statement-breakpoint
CREATE INDEX `customers_email_idx` ON `customers` (`email`);--> statement-breakpoint
CREATE INDEX `customers_status_idx` ON `customers` (`status`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sku` text NOT NULL,
	`description` text,
	`price` real NOT NULL,
	`stock` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`category` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_sku_unique` ON `products` (`sku`);--> statement-breakpoint
CREATE INDEX `products_sku_idx` ON `products` (`sku`);--> statement-breakpoint
CREATE INDEX `products_status_idx` ON `products` (`status`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price` real NOT NULL,
	`total` real NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `orders_customer_idx` ON `orders` (`customer_id`);--> statement-breakpoint
CREATE INDEX `orders_product_idx` ON `orders` (`product_id`);--> statement-breakpoint
CREATE INDEX `orders_status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `orders_created_idx` ON `orders` (`created_at`);--> statement-breakpoint
CREATE TABLE `employees` (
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
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `employees_email_unique` ON `employees` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_employee_number_unique` ON `employees` (`employee_number`);--> statement-breakpoint
CREATE INDEX `employees_email_idx` ON `employees` (`email`);--> statement-breakpoint
CREATE INDEX `employees_employee_number_idx` ON `employees` (`employee_number`);--> statement-breakpoint
CREATE INDEX `employees_status_idx` ON `employees` (`status`);--> statement-breakpoint
CREATE INDEX `employees_department_idx` ON `employees` (`department_id`);--> statement-breakpoint
CREATE INDEX `employees_role_idx` ON `employees` (`role_id`);--> statement-breakpoint
CREATE INDEX `employees_manager_idx` ON `employees` (`manager_id`);--> statement-breakpoint
CREATE TABLE `departments` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`parent_id` text,
	`head_employee_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `departments_name_unique` ON `departments` (`name`);--> statement-breakpoint
CREATE INDEX `departments_name_idx` ON `departments` (`name`);--> statement-breakpoint
CREATE INDEX `departments_parent_idx` ON `departments` (`parent_id`);--> statement-breakpoint
CREATE TABLE `roles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`level` integer DEFAULT 1 NOT NULL,
	`is_system` integer DEFAULT false NOT NULL,
	`is_hr` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `roles_name_unique` ON `roles` (`name`);--> statement-breakpoint
CREATE INDEX `roles_name_idx` ON `roles` (`name`);--> statement-breakpoint
CREATE INDEX `roles_level_idx` ON `roles` (`level`);--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`action` text NOT NULL,
	`old_values` text,
	`new_values` text,
	`actor_id` text,
	`actor_name` text NOT NULL,
	`actor_email` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_logs_entity_idx` ON `audit_logs` (`entity`,`entity_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_actor_idx` ON `audit_logs` (`actor_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_action_idx` ON `audit_logs` (`action`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_created_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE TABLE `business_trips` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`destination` text NOT NULL,
	`purpose` text NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer NOT NULL,
	`estimated_budget` real NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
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
CREATE INDEX `business_trips_employee_idx` ON `business_trips` (`employee_id`);--> statement-breakpoint
CREATE INDEX `business_trips_status_idx` ON `business_trips` (`status`);--> statement-breakpoint
CREATE INDEX `business_trips_start_date_idx` ON `business_trips` (`start_date`);--> statement-breakpoint
CREATE INDEX `business_trips_created_idx` ON `business_trips` (`created_at`);--> statement-breakpoint
CREATE INDEX `business_trips_manager_idx` ON `business_trips` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `business_trips_hr_idx` ON `business_trips` (`hr_decision_by`);--> statement-breakpoint
CREATE TABLE `attendance_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`work_date` integer NOT NULL,
	`clock_in` integer,
	`clock_out` integer,
	`worked_minutes` integer,
	`source` text DEFAULT 'self' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_logs_emp_date_uq` ON `attendance_logs` (`employee_id`,`work_date`);--> statement-breakpoint
CREATE INDEX `attendance_logs_employee_idx` ON `attendance_logs` (`employee_id`);--> statement-breakpoint
CREATE TABLE `leave_balances` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`leave_type` text NOT NULL,
	`year` integer NOT NULL,
	`quota_days` real DEFAULT 0 NOT NULL,
	`used_days` real DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `leave_balances_emp_year_type_uq` ON `leave_balances` (`employee_id`,`year`,`leave_type`);--> statement-breakpoint
CREATE INDEX `leave_balances_employee_idx` ON `leave_balances` (`employee_id`);--> statement-breakpoint
CREATE TABLE `leave_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`leave_type` text NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer NOT NULL,
	`days` real NOT NULL,
	`reason` text,
	`status` text DEFAULT 'pending_manager' NOT NULL,
	`manager_decision_by` text,
	`manager_decision_at` integer,
	`manager_comment` text,
	`hr_decision_by` text,
	`hr_decision_at` integer,
	`hr_comment` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`manager_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`hr_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `leave_requests_employee_idx` ON `leave_requests` (`employee_id`,`start_date`,`end_date`);--> statement-breakpoint
CREATE INDEX `leave_requests_status_idx` ON `leave_requests` (`status`);--> statement-breakpoint
CREATE INDEX `leave_requests_manager_idx` ON `leave_requests` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `leave_requests_hr_idx` ON `leave_requests` (`hr_decision_by`);--> statement-breakpoint
CREATE TABLE `permit_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`permit_date` integer NOT NULL,
	`type` text NOT NULL,
	`reason` text,
	`start_minutes` integer,
	`end_minutes` integer,
	`status` text DEFAULT 'pending_manager' NOT NULL,
	`manager_decision_by` text,
	`manager_decision_at` integer,
	`manager_comment` text,
	`hr_decision_by` text,
	`hr_decision_at` integer,
	`hr_comment` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`manager_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`hr_decision_by`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `permit_requests_employee_idx` ON `permit_requests` (`employee_id`,`permit_date`);--> statement-breakpoint
CREATE INDEX `permit_requests_status_idx` ON `permit_requests` (`status`);--> statement-breakpoint
CREATE INDEX `permit_requests_manager_idx` ON `permit_requests` (`manager_decision_by`);--> statement-breakpoint
CREATE INDEX `permit_requests_hr_idx` ON `permit_requests` (`hr_decision_by`);