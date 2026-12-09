-- Admin-controlled manual payment configuration and review workflow.
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `subscriptionEndsAt` timestamp NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `payment_methods` (
  `id` int AUTO_INCREMENT PRIMARY KEY,
  `type` enum('crypto','paypal','visa') NOT NULL UNIQUE,
  `enabled` boolean NOT NULL DEFAULT false,
  `instructions` text NULL,
  `paypalEmail` varchar(320) NULL,
  `visaPaymentUrl` varchar(1024) NULL,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `crypto_wallets` (
  `id` int AUTO_INCREMENT PRIMARY KEY,
  `asset` varchar(32) NOT NULL,
  `network` varchar(64) NOT NULL,
  `address` varchar(256) NOT NULL,
  `instructions` text NULL,
  `enabled` boolean NOT NULL DEFAULT true,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `subscription_plans` (
  `id` int AUTO_INCREMENT PRIMARY KEY,
  `plan` enum('pro','business') NOT NULL UNIQUE,
  `priceUsd` decimal(10,2) NOT NULL,
  `durationDays` int NOT NULL,
  `enabled` boolean NOT NULL DEFAULT true,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `payment_requests` (
  `id` int AUTO_INCREMENT PRIMARY KEY,
  `userId` int NOT NULL,
  `plan` enum('pro','business') NOT NULL,
  `amountUsd` decimal(10,2) NOT NULL,
  `paymentMethod` enum('crypto','paypal','visa') NOT NULL,
  `walletId` int NULL,
  `transactionReference` varchar(256) NOT NULL,
  `receiptKey` varchar(512) NULL,
  `receiptName` varchar(255) NULL,
  `receiptMimeType` varchar(100) NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `adminNote` text NULL,
  `reviewedBy` int NULL,
  `reviewedAt` timestamp NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `payment_requests_user_idx` (`userId`),
  INDEX `payment_requests_status_idx` (`status`)
);
--> statement-breakpoint

INSERT INTO `payment_methods` (`type`, `enabled`, `instructions`)
VALUES
  ('crypto', false, 'Send the exact amount to one of the enabled wallets and submit the transaction ID.'),
  ('paypal', false, 'Send the exact amount using PayPal and submit the PayPal transaction reference.'),
  ('visa', false, 'Complete payment using the secure payment link, then submit the payment reference.')
ON DUPLICATE KEY UPDATE `type` = VALUES(`type`);
--> statement-breakpoint

INSERT INTO `subscription_plans` (`plan`, `priceUsd`, `durationDays`, `enabled`)
VALUES ('pro', 9.99, 30, true), ('business', 19.99, 30, true)
ON DUPLICATE KEY UPDATE `plan` = VALUES(`plan`);
