-- SaaS plans and server-controlled 15-day trial.
ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `plan` enum('free','pro','business') NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS `planStatus` enum('active','pending') NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `trialStartedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS `trialEndsAt` timestamp NULL;
--> statement-breakpoint

-- Existing accounts receive a trial measured from their original creation date.
UPDATE `users`
SET `trialStartedAt` = `createdAt`,
    `trialEndsAt` = DATE_ADD(`createdAt`, INTERVAL 15 DAY)
WHERE `trialEndsAt` IS NULL;
