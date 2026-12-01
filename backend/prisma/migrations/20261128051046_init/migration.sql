-- CreateTable
CREATE TABLE `Organization` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `tagline` VARCHAR(255) NULL,
    `shortDescription` TEXT NOT NULL,
    `about` TEXT NOT NULL,
    `story` TEXT NULL,
    `mission` TEXT NOT NULL,
    `vision` TEXT NOT NULL,
    `coreValues` TEXT NOT NULL,
    `timeline` TEXT NULL,
    `foundedYear` INTEGER NULL,
    `registrationType` VARCHAR(120) NULL,
    `registrationNumber` VARCHAR(120) NULL,
    `registrationVerified` BOOLEAN NOT NULL DEFAULT false,
    `taxExemptionDetails` TEXT NULL,
    `taxExemptionVerified` BOOLEAN NOT NULL DEFAULT false,
    `pan` VARCHAR(20) NULL,
    `email` VARCHAR(190) NULL,
    `phone` VARCHAR(30) NULL,
    `whatsapp` VARCHAR(30) NULL,
    `addressLine` VARCHAR(255) NULL,
    `city` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `country` VARCHAR(100) NOT NULL DEFAULT 'India',
    `postalCode` VARCHAR(20) NULL,
    `latitude` DECIMAL(10, 7) NULL,
    `longitude` DECIMAL(10, 7) NULL,
    `socialLinks` TEXT NULL,
    `logoUrl` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TeamMember` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `role` VARCHAR(150) NOT NULL,
    `bio` TEXT NULL,
    `photoUrl` VARCHAR(500) NULL,
    `isFounder` BOOLEAN NOT NULL DEFAULT false,
    `isPlaceholder` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `TeamMember_organizationId_isPublished_sortOrder_idx`(`organizationId`, `isPublished`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SiteSetting` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(100) NOT NULL,
    `value` TEXT NOT NULL,
    `description` VARCHAR(255) NULL,
    `isPublic` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SiteSetting_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Cause` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(120) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `category` VARCHAR(60) NOT NULL,
    `icon` VARCHAR(40) NOT NULL DEFAULT 'Heart',
    `shortDescription` VARCHAR(400) NOT NULL,
    `description` TEXT NOT NULL,
    `objectives` TEXT NOT NULL,
    `activities` TEXT NOT NULL,
    `coverImage` VARCHAR(500) NOT NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Cause_slug_key`(`slug`),
    INDEX `Cause_isActive_sortOrder_idx`(`isActive`, `sortOrder`),
    INDEX `Cause_category_idx`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(140) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `summary` VARCHAR(400) NOT NULL,
    `description` TEXT NOT NULL,
    `location` VARCHAR(160) NOT NULL,
    `image` VARCHAR(500) NOT NULL,
    `startDate` DATE NULL,
    `endDate` DATE NULL,
    `budget` DECIMAL(14, 2) NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'INR',
    `progress` TINYINT NOT NULL DEFAULT 0,
    `beneficiaries` INTEGER NULL,
    `status` ENUM('UPCOMING', 'ACTIVE', 'COMPLETED') NOT NULL DEFAULT 'UPCOMING',
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `isSample` BOOLEAN NOT NULL DEFAULT false,
    `causeId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Project_slug_key`(`slug`),
    INDEX `Project_status_isPublished_idx`(`status`, `isPublished`),
    INDEX `Project_causeId_idx`(`causeId`),
    INDEX `Project_isFeatured_idx`(`isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Event` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(140) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `summary` VARCHAR(400) NOT NULL,
    `description` TEXT NOT NULL,
    `image` VARCHAR(500) NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NULL,
    `location` VARCHAR(200) NOT NULL,
    `venue` VARCHAR(200) NULL,
    `capacity` INTEGER NULL,
    `registrationOpen` BOOLEAN NOT NULL DEFAULT true,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `isSample` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Event_slug_key`(`slug`),
    INDEX `Event_startDate_isPublished_idx`(`startDate`, `isPublished`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EventRegistration` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `referenceId` VARCHAR(40) NOT NULL,
    `eventId` INTEGER NOT NULL,
    `fullName` VARCHAR(120) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `attendees` TINYINT NOT NULL DEFAULT 1,
    `message` TEXT NULL,
    `status` ENUM('CONFIRMED', 'CANCELLED', 'WAITLISTED') NOT NULL DEFAULT 'CONFIRMED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EventRegistration_referenceId_key`(`referenceId`),
    INDEX `EventRegistration_eventId_status_idx`(`eventId`, `status`),
    UNIQUE INDEX `EventRegistration_eventId_email_key`(`eventId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Gallery` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(180) NOT NULL,
    `description` VARCHAR(500) NULL,
    `alt` VARCHAR(255) NOT NULL,
    `type` ENUM('IMAGE', 'VIDEO') NOT NULL DEFAULT 'IMAGE',
    `category` VARCHAR(60) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `cloudinaryPublicId` VARCHAR(255) NULL,
    `thumbnailUrl` VARCHAR(500) NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `isSample` BOOLEAN NOT NULL DEFAULT false,
    `projectId` INTEGER NULL,
    `eventId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Gallery_category_isPublished_idx`(`category`, `isPublished`),
    INDEX `Gallery_type_idx`(`type`),
    INDEX `Gallery_projectId_idx`(`projectId`),
    INDEX `Gallery_eventId_idx`(`eventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Testimonial` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `quote` TEXT NOT NULL,
    `name` VARCHAR(120) NULL,
    `isAnonymous` BOOLEAN NOT NULL DEFAULT false,
    `role` VARCHAR(120) NULL,
    `location` VARCHAR(120) NULL,
    `photoUrl` VARCHAR(500) NULL,
    `photoConsent` BOOLEAN NOT NULL DEFAULT false,
    `consentObtained` BOOLEAN NOT NULL DEFAULT false,
    `isPublished` BOOLEAN NOT NULL DEFAULT false,
    `isSample` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Testimonial_isPublished_consentObtained_idx`(`isPublished`, `consentObtained`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SuccessStory` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(140) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `beneficiaryName` VARCHAR(120) NULL,
    `isAnonymous` BOOLEAN NOT NULL DEFAULT true,
    `location` VARCHAR(120) NULL,
    `summary` VARCHAR(400) NOT NULL,
    `story` TEXT NOT NULL,
    `photoUrl` VARCHAR(500) NULL,
    `photoConsent` BOOLEAN NOT NULL DEFAULT false,
    `consentObtained` BOOLEAN NOT NULL DEFAULT false,
    `isPublished` BOOLEAN NOT NULL DEFAULT false,
    `isSample` BOOLEAN NOT NULL DEFAULT false,
    `causeId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SuccessStory_slug_key`(`slug`),
    INDEX `SuccessStory_isPublished_consentObtained_idx`(`isPublished`, `consentObtained`),
    INDEX `SuccessStory_causeId_idx`(`causeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Donor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(190) NOT NULL,
    `fullName` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Donor_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Donation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `referenceId` VARCHAR(40) NOT NULL,
    `receiptNumber` VARCHAR(40) NULL,
    `donorId` INTEGER NOT NULL,
    `causeId` INTEGER NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'INR',
    `purpose` VARCHAR(120) NOT NULL,
    `message` VARCHAR(500) NULL,
    `isAnonymous` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('CREATED', 'SUCCESS', 'FAILED') NOT NULL DEFAULT 'CREATED',
    `provider` VARCHAR(20) NOT NULL DEFAULT 'razorpay',
    `razorpayOrderId` VARCHAR(64) NOT NULL,
    `razorpayPaymentId` VARCHAR(64) NULL,
    `razorpaySignature` VARCHAR(128) NULL,
    `paymentMethod` VARCHAR(30) NULL,
    `failureReason` VARCHAR(255) NULL,
    `paidAt` DATETIME(3) NULL,
    `emailSentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Donation_referenceId_key`(`referenceId`),
    UNIQUE INDEX `Donation_receiptNumber_key`(`receiptNumber`),
    UNIQUE INDEX `Donation_razorpayOrderId_key`(`razorpayOrderId`),
    UNIQUE INDEX `Donation_razorpayPaymentId_key`(`razorpayPaymentId`),
    INDEX `Donation_donorId_idx`(`donorId`),
    INDEX `Donation_causeId_idx`(`causeId`),
    INDEX `Donation_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Volunteer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `referenceId` VARCHAR(40) NOT NULL,
    `fullName` VARCHAR(120) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `dateOfBirth` DATE NOT NULL,
    `gender` VARCHAR(30) NULL,
    `address` VARCHAR(255) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `occupation` VARCHAR(120) NOT NULL,
    `skills` TEXT NOT NULL,
    `interests` TEXT NOT NULL,
    `availability` VARCHAR(60) NOT NULL,
    `message` TEXT NULL,
    `consentAt` DATETIME(3) NOT NULL,
    `status` ENUM('RECEIVED', 'CONTACTED', 'ACCEPTED', 'DECLINED') NOT NULL DEFAULT 'RECEIVED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Volunteer_referenceId_key`(`referenceId`),
    INDEX `Volunteer_email_idx`(`email`),
    INDEX `Volunteer_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ContactEnquiry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `referenceId` VARCHAR(40) NOT NULL,
    `fullName` VARCHAR(120) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `subject` VARCHAR(180) NOT NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('NEW', 'IN_PROGRESS', 'RESOLVED') NOT NULL DEFAULT 'NEW',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ContactEnquiry_referenceId_key`(`referenceId`),
    INDEX `ContactEnquiry_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `ContactEnquiry_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NewsletterSubscriber` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(190) NOT NULL,
    `status` ENUM('SUBSCRIBED', 'UNSUBSCRIBED') NOT NULL DEFAULT 'SUBSCRIBED',
    `unsubscribeToken` VARCHAR(64) NOT NULL,
    `source` VARCHAR(60) NULL,
    `subscribedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `unsubscribedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `NewsletterSubscriber_email_key`(`email`),
    UNIQUE INDEX `NewsletterSubscriber_unsubscribeToken_key`(`unsubscribeToken`),
    INDEX `NewsletterSubscriber_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TeamMember` ADD CONSTRAINT `TeamMember_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_causeId_fkey` FOREIGN KEY (`causeId`) REFERENCES `Cause`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventRegistration` ADD CONSTRAINT `EventRegistration_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `Event`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Gallery` ADD CONSTRAINT `Gallery_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Gallery` ADD CONSTRAINT `Gallery_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `Event`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SuccessStory` ADD CONSTRAINT `SuccessStory_causeId_fkey` FOREIGN KEY (`causeId`) REFERENCES `Cause`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Donation` ADD CONSTRAINT `Donation_donorId_fkey` FOREIGN KEY (`donorId`) REFERENCES `Donor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Donation` ADD CONSTRAINT `Donation_causeId_fkey` FOREIGN KEY (`causeId`) REFERENCES `Cause`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
