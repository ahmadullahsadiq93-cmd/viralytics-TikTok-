-- Official TikTok Display API connection metadata.
-- Access and refresh tokens are encrypted by the application before storage.
CREATE TABLE IF NOT EXISTS `tiktok_connections` (
  `id` int AUTO_INCREMENT PRIMARY KEY,
  `userId` int NOT NULL UNIQUE,
  `tiktokOpenId` varchar(128) NOT NULL,
  `accessTokenEncrypted` text NOT NULL,
  `refreshTokenEncrypted` text NOT NULL,
  `scope` varchar(1000) NOT NULL,
  `accessTokenExpiresAt` timestamp NOT NULL,
  `refreshTokenExpiresAt` timestamp NOT NULL,
  `displayName` varchar(255) NULL,
  `avatarUrl` varchar(1024) NULL,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `tiktok_connections_open_id_idx` (`tiktokOpenId`)
);
