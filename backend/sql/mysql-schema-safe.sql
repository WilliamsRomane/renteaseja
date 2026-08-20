CREATE DATABASE IF NOT EXISTS `rentease`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `rentease`;

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `resetPasswordTokenHash` VARCHAR(255) NULL,
  `resetPasswordExpiresAt` DATETIME NULL,
  `stripeCustomerId` VARCHAR(255) NULL,
  `stripeSubscriptionId` VARCHAR(255) NULL,
  `subscriptionStatus` VARCHAR(255) NULL,
  `subscriptionPlan` VARCHAR(255) NULL,
  `subscriptionCurrentPeriodEnd` DATETIME NULL,
  `flwSubaccountId` VARCHAR(255) NULL,
  `flwPayoutCountry` VARCHAR(255) NULL,
  `flwPayoutBankCode` VARCHAR(255) NULL,
  `flwPayoutBankName` VARCHAR(255) NULL,
  `flwPayoutAccountNumber` VARCHAR(255) NULL,
  `flwPayoutBusinessName` VARCHAR(255) NULL,
  `flwPayoutBusinessMobile` VARCHAR(255) NULL,
  `flwPayoutBranchCode` VARCHAR(255) NULL,
  `flwPayoutSwiftCode` VARCHAR(255) NULL,
  `flwPayoutRoutingNumber` VARCHAR(255) NULL,
  `role` ENUM('tenant', 'landlord') NOT NULL,
  `phone` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `properties` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `landlordId` INT UNSIGNED NOT NULL,
  `address` VARCHAR(255) NOT NULL,
  `rentAmount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `dueDay` INT UNSIGNED NOT NULL DEFAULT 1,
  `gracePeriodDays` INT UNSIGNED NOT NULL DEFAULT 5,
  `dailyLateFee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `lateFee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `properties_landlordId_idx` (`landlordId`),
  CONSTRAINT `properties_landlordId_fk`
    FOREIGN KEY (`landlordId`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tenants` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `userId` INT UNSIGNED NOT NULL,
  `propertyId` INT UNSIGNED NOT NULL,
  `rentAmount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `nextDueDate` DATE NULL,
  `paymentMethod` VARCHAR(255) NULL,
  `landlordBankName` VARCHAR(255) NULL,
  `landlordAccountName` VARCHAR(255) NULL,
  `landlordAccountNumber` VARCHAR(255) NULL,
  `landlordBranch` VARCHAR(255) NULL,
  `landlordAccountType` VARCHAR(255) NULL,
  `landlordRoutingNumber` VARCHAR(255) NULL,
  `landlordLynxPhoneNumber` VARCHAR(255) NULL,
  `paymentInstructions` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `tenants_userId_idx` (`userId`),
  KEY `tenants_propertyId_idx` (`propertyId`),
  CONSTRAINT `tenants_userId_fk`
    FOREIGN KEY (`userId`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `tenants_propertyId_fk`
    FOREIGN KEY (`propertyId`) REFERENCES `properties` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenantId` INT UNSIGNED NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `balanceRemaining` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `status` ENUM('pending', 'paid', 'failed') NOT NULL DEFAULT 'pending',
  `paymentDate` DATETIME NULL,
  `transactionId` VARCHAR(255) NULL,
  `paymentProvider` VARCHAR(255) NULL,
  `providerTransactionId` VARCHAR(255) NULL,
  `description` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `payments_tenantId_idx` (`tenantId`),
  CONSTRAINT `payments_tenantId_fk`
    FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `landlordId` INT UNSIGNED NOT NULL,
  `tenantId` INT UNSIGNED NULL,
  `propertyId` INT UNSIGNED NULL,
  `type` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `isRead` TINYINT(1) NOT NULL DEFAULT 0,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `notifications_landlordId_idx` (`landlordId`),
  KEY `notifications_tenantId_idx` (`tenantId`),
  KEY `notifications_propertyId_idx` (`propertyId`),
  CONSTRAINT `notifications_landlordId_fk`
    FOREIGN KEY (`landlordId`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `notifications_tenantId_fk`
    FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `notifications_propertyId_fk`
    FOREIGN KEY (`propertyId`) REFERENCES `properties` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `maintenance_requests` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `landlordId` INT UNSIGNED NOT NULL,
  `tenantId` INT UNSIGNED NOT NULL,
  `propertyId` INT UNSIGNED NOT NULL,
  `issueTitle` VARCHAR(255) NOT NULL,
  `issueDescription` TEXT NOT NULL,
  `status` ENUM('open', 'in_progress', 'resolved') NOT NULL DEFAULT 'open',
  `landlordResponse` TEXT NULL,
  `landlordRespondedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `maintenance_requests_landlordId_idx` (`landlordId`),
  KEY `maintenance_requests_tenantId_idx` (`tenantId`),
  KEY `maintenance_requests_propertyId_idx` (`propertyId`),
  CONSTRAINT `maintenance_requests_landlordId_fk`
    FOREIGN KEY (`landlordId`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `maintenance_requests_tenantId_fk`
    FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `maintenance_requests_propertyId_fk`
    FOREIGN KEY (`propertyId`) REFERENCES `properties` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feedback` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `name` VARCHAR(255) NOT NULL,
  `runAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `resetPasswordTokenHash` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `resetPasswordExpiresAt` DATETIME NULL,
  ADD COLUMN IF NOT EXISTS `stripeCustomerId` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `stripeSubscriptionId` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `subscriptionStatus` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `subscriptionPlan` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `subscriptionCurrentPeriodEnd` DATETIME NULL,
  ADD COLUMN IF NOT EXISTS `flwSubaccountId` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutCountry` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutBankCode` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutBankName` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutAccountNumber` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutBusinessName` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutBusinessMobile` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutBranchCode` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutSwiftCode` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `flwPayoutRoutingNumber` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `phone` VARCHAR(255) NULL;

ALTER TABLE `properties`
  ADD COLUMN IF NOT EXISTS `gracePeriodDays` INT UNSIGNED NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS `dailyLateFee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS `lateFee` DECIMAL(10,2) NOT NULL DEFAULT 0.00;

ALTER TABLE `tenants`
  ADD COLUMN IF NOT EXISTS `paymentMethod` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordBankName` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordAccountName` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordAccountNumber` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordBranch` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordAccountType` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordRoutingNumber` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `landlordLynxPhoneNumber` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `paymentInstructions` TEXT NULL;

ALTER TABLE `payments`
  ADD COLUMN IF NOT EXISTS `balanceRemaining` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS `paymentProvider` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `providerTransactionId` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `description` VARCHAR(255) NULL;

INSERT IGNORE INTO `schema_migrations` (`name`, `runAt`) VALUES
  ('202604250001-initial-schema', NOW()),
  ('202604260001-add-payment-provider-fields', NOW()),
  ('202604260002-add-landlord-payout-fields', NOW());
