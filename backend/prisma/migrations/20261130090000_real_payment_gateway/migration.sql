-- Real Razorpay payment lifecycle: full status set, refunds, webhook idempotency and audit trail.
-- Hand-written so existing rows are renamed/converted (not dropped). Compatible with MySQL 8 and MariaDB 10.4+.

-- ───────── Donor ─────────
ALTER TABLE `Donor` CHANGE COLUMN `phone` `mobile` VARCHAR(20) NOT NULL;

-- ───────── Donation: status values ─────────
-- 1) Widen the enum so old and new values can coexist during the conversion.
ALTER TABLE `Donation` MODIFY `status` ENUM('CREATED', 'SUCCESS', 'FAILED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'REFUNDED', 'PARTIALLY_REFUNDED') NOT NULL DEFAULT 'CREATED';

-- 2) Rows produced by the removed development "mock" gateway were never real payments.
--    They are kept for the record but can never count as successful donations or produce receipts.
UPDATE `Donation`
SET `status` = 'FAILED',
    `receiptNumber` = NULL,
    `failureReason` = 'Simulated development payment (mock gateway) - not a real transaction'
WHERE `provider` = 'mock';

-- 3) Previously verified Razorpay payments were confirmed as captured before being marked SUCCESS.
UPDATE `Donation` SET `status` = 'CAPTURED' WHERE `status` = 'SUCCESS';

-- 4) Drop indexes that reference renamed columns (recreated below with Prisma's names).
DROP INDEX `Donation_referenceId_key` ON `Donation`;
DROP INDEX `Donation_razorpayOrderId_key` ON `Donation`;
DROP INDEX `Donation_razorpayPaymentId_key` ON `Donation`;
DROP INDEX `Donation_status_createdAt_idx` ON `Donation`;
DROP INDEX `Donation_status_paidAt_idx` ON `Donation`;

-- 5) Rename columns to the payment-domain names.
ALTER TABLE `Donation`
    CHANGE COLUMN `referenceId` `donationReference` VARCHAR(40) NOT NULL,
    CHANGE COLUMN `isAnonymous` `anonymous` BOOLEAN NOT NULL DEFAULT false,
    CHANGE COLUMN `status` `paymentStatus` ENUM('PENDING', 'CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED') NOT NULL DEFAULT 'PENDING',
    CHANGE COLUMN `provider` `paymentGateway` VARCHAR(20) NOT NULL DEFAULT 'razorpay',
    CHANGE COLUMN `razorpayOrderId` `gatewayOrderId` VARCHAR(64) NULL,
    CHANGE COLUMN `razorpayPaymentId` `gatewayPaymentId` VARCHAR(64) NULL,
    CHANGE COLUMN `paidAt` `capturedAt` DATETIME(3) NULL,
    DROP COLUMN `razorpaySignature`;

-- 6) New columns. Existing rows predate live credentials, so they are recorded as TEST mode.
ALTER TABLE `Donation`
    ADD COLUMN `idempotencyKey` VARCHAR(64) NULL,
    ADD COLUMN `requestFingerprint` VARCHAR(64) NULL,
    ADD COLUMN `amountRefunded` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `gatewayMode` ENUM('TEST', 'LIVE') NOT NULL DEFAULT 'TEST',
    ADD COLUMN `authorizedAt` DATETIME(3) NULL,
    ADD COLUMN `lastReconciledAt` DATETIME(3) NULL;
-- gatewayMode has no default in the schema: every new donation must state its mode explicitly.
ALTER TABLE `Donation` MODIFY `gatewayMode` ENUM('TEST', 'LIVE') NOT NULL;

-- 7) Indexes.
CREATE UNIQUE INDEX `Donation_donationReference_key` ON `Donation`(`donationReference`);
CREATE UNIQUE INDEX `Donation_idempotencyKey_key` ON `Donation`(`idempotencyKey`);
CREATE UNIQUE INDEX `Donation_gatewayOrderId_key` ON `Donation`(`gatewayOrderId`);
CREATE UNIQUE INDEX `Donation_gatewayPaymentId_key` ON `Donation`(`gatewayPaymentId`);
CREATE INDEX `Donation_paymentStatus_createdAt_idx` ON `Donation`(`paymentStatus`, `createdAt`);
CREATE INDEX `Donation_paymentStatus_capturedAt_idx` ON `Donation`(`paymentStatus`, `capturedAt`);
CREATE INDEX `Donation_gatewayMode_paymentStatus_idx` ON `Donation`(`gatewayMode`, `paymentStatus`);
CREATE INDEX `Donation_paymentMethod_idx` ON `Donation`(`paymentMethod`);

-- ───────── New tables ─────────
CREATE TABLE `PaymentWebhookEvent` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `gatewayEventId` VARCHAR(64) NOT NULL,
    `eventType` VARCHAR(60) NOT NULL,
    `processingStatus` ENUM('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED') NOT NULL DEFAULT 'RECEIVED',
    `donationId` INTEGER NULL,
    `entityId` VARCHAR(64) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 1,
    `errorMessage` VARCHAR(255) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PaymentWebhookEvent_gatewayEventId_key`(`gatewayEventId`),
    INDEX `PaymentWebhookEvent_donationId_idx`(`donationId`),
    INDEX `PaymentWebhookEvent_processingStatus_createdAt_idx`(`processingStatus`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Refund` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `donationId` INTEGER NOT NULL,
    `gatewayRefundId` VARCHAR(64) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `status` ENUM('PENDING', 'PROCESSED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Refund_gatewayRefundId_key`(`gatewayRefundId`),
    INDEX `Refund_donationId_idx`(`donationId`),
    INDEX `Refund_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PaymentAuditLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `donationId` INTEGER NOT NULL,
    `action` VARCHAR(60) NOT NULL,
    `fromStatus` ENUM('PENDING', 'CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED') NULL,
    `toStatus` ENUM('PENDING', 'CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED') NULL,
    `source` VARCHAR(20) NOT NULL,
    `detail` VARCHAR(500) NULL,
    `adminId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PaymentAuditLog_donationId_createdAt_idx`(`donationId`, `createdAt`),
    INDEX `PaymentAuditLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PaymentWebhookEvent` ADD CONSTRAINT `PaymentWebhookEvent_donationId_fkey` FOREIGN KEY (`donationId`) REFERENCES `Donation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_donationId_fkey` FOREIGN KEY (`donationId`) REFERENCES `Donation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `PaymentAuditLog` ADD CONSTRAINT `PaymentAuditLog_donationId_fkey` FOREIGN KEY (`donationId`) REFERENCES `Donation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
