-- AlterTable
ALTER TABLE `Organization` ADD COLUMN `topBar` TEXT NULL;

-- Default content for the existing organisation (editable in Admin → About Us & Organisation → Top bar)
UPDATE `Organization` SET `topBar` = '{"enabled":true,"text":"An ISO 9001 : 2015 Certified Organization","items":[{"label":"Darpan ID","value":"TN/2021/0290618"},{"label":"80G","value":"AAATF8369HF20221"},{"label":"CSR","value":"CSR00055360"}]}' WHERE `topBar` IS NULL;
