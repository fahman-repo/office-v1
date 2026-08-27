CREATE TABLE `permission_roles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`is_system` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `permission_roles_name_unique` ON `permission_roles` (`name`);--> statement-breakpoint
CREATE INDEX `permission_roles_name_idx` ON `permission_roles` (`name`);--> statement-breakpoint
CREATE TABLE `permissions` (
	`role_id` text NOT NULL,
	`resource` text NOT NULL,
	`action` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`role_id`, `resource`, `action`),
	FOREIGN KEY (`role_id`) REFERENCES `permission_roles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `permissions_resource_idx` ON `permissions` (`resource`,`action`);--> statement-breakpoint
ALTER TABLE `users` ADD `permission_role_id` text REFERENCES permission_roles(id);