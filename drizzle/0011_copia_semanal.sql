ALTER TABLE `profile` ADD `backup_reminder_weekday` integer;--> statement-breakpoint
ALTER TABLE `profile` ADD `backup_reminder_hour` integer DEFAULT 20 NOT NULL;