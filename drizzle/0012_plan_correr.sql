ALTER TABLE `cardio_session` ADD `run_plan_key` text;--> statement-breakpoint
ALTER TABLE `profile` ADD `run_plan_active` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `run_plan_week` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `run_plan_session` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `run_plan_days` text;