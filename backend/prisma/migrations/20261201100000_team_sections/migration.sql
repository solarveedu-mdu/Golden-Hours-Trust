-- AlterTable
ALTER TABLE `TeamMember` ADD COLUMN `facebookUrl` VARCHAR(300) NULL,
    ADD COLUMN `instagramUrl` VARCHAR(300) NULL,
    ADD COLUMN `linkedinUrl` VARCHAR(300) NULL,
    ADD COLUMN `section` ENUM('LEADERSHIP', 'BOARD', 'TRAINER', 'COORDINATOR') NOT NULL DEFAULT 'LEADERSHIP',
    ADD COLUMN `xUrl` VARCHAR(300) NULL;

-- CreateIndex
CREATE INDEX `TeamMember_section_sortOrder_idx` ON `TeamMember`(`section`, `sortOrder`);

