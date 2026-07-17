-- CreateTable
CREATE TABLE `realm_registry` (
    `id` VARCHAR(191) NOT NULL,
    `realmName` VARCHAR(191) NOT NULL,
    `orgSlug` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NULL,
    `serviceAccountClientId` VARCHAR(191) NOT NULL,
    `serviceAccountSecretEnc` LONGBLOB NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `realm_registry_realmName_key`(`realmName`),
    UNIQUE INDEX `realm_registry_orgSlug_key`(`orgSlug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;