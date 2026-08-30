ALTER TABLE `products` ADD `min_stock` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TABLE `product_stock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`delta` integer NOT NULL,
	`type` text NOT NULL,
	`reference_type` text,
	`reference_id` text,
	`notes` text,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `product_stock_movements_product_idx` ON `product_stock_movements` (`product_id`);--> statement-breakpoint
CREATE INDEX `product_stock_movements_created_idx` ON `product_stock_movements` (`created_at`);
