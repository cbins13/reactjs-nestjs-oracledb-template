CREATE TABLE `users`(
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `organization_id` CHAR(26) NOT NULL,
    `public_id` VARCHAR(36) NULL,
    `name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password` VARCHAR(60) NULL,
    `preferences` TEXT NULL,
    `remember_token` VARCHAR(100) NULL,
    `invitation_token` VARCHAR(36) NULL,
    `invited_at` TIMESTAMP NULL,
    `invitation_accepted_at` TIMESTAMP NULL,
    `invited_by_id` INT UNSIGNED NULL,
    `avatar` VARCHAR(255) NULL,
    `sso_provider` VARCHAR(255) NULL,
    `sso_id` VARCHAR(255) NULL,
    `subsonic_api_key` TEXT NULL,
    `subsonic_api_key_hash` VARCHAR(64) NULL,
    `two_factor_secret` TEXT NULL,
    `two_factor_recovery_codes` TEXT NULL,
    `two_factor_confirmed_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Koel user accounts';
ALTER TABLE
    `users` ADD UNIQUE `users_sso_provider_sso_id_unique`(`sso_provider`, `sso_id`);
ALTER TABLE
    `users` ADD INDEX `users_organization_id_index`(`organization_id`);
ALTER TABLE
    `users` ADD UNIQUE `users_public_id_unique`(`public_id`);
ALTER TABLE
    `users` ADD UNIQUE `users_email_unique`(`email`);
ALTER TABLE
    `users` ADD INDEX `users_invitation_token_index`(`invitation_token`);
ALTER TABLE
    `users` ADD INDEX `users_sso_id_index`(`sso_id`);
ALTER TABLE
    `users` ADD UNIQUE `users_subsonic_api_key_hash_unique`(`subsonic_api_key_hash`);
CREATE TABLE `organizations`(
    `id` CHAR(26) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Multi-tenant organizations';
ALTER TABLE
    `organizations` ADD UNIQUE `organizations_slug_unique`(`slug`);
CREATE TABLE `themes`(
    `id` CHAR(26) NOT NULL,
    `user_id` INT UNSIGNED NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `thumbnail` VARCHAR(255) NULL,
    `properties` TEXT NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'User-defined UI themes';
ALTER TABLE
    `themes` ADD INDEX `themes_user_id_index`(`user_id`);
CREATE TABLE `artists`(
    `id` CHAR(26) NOT NULL,
    `name` VARCHAR(4064) NOT NULL,
    `image` VARCHAR(255) NULL,
    `user_id` INT UNSIGNED NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Music artists (user-scoped)';
ALTER TABLE
    `artists` ADD INDEX `artists_user_id_index`(`user_id`);
CREATE TABLE `albums`(
    `id` CHAR(26) NOT NULL,
    `name` VARCHAR(4064) NOT NULL,
    `cover` VARCHAR(255) NOT NULL,
    `artist_id` CHAR(26) NULL,
    `artist_name` VARCHAR(255) NULL,
    `year` SMALLINT NULL,
    `user_id` INT UNSIGNED NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Music albums (user-scoped)';
ALTER TABLE
    `albums` ADD INDEX `albums_artist_id_index`(`artist_id`);
ALTER TABLE
    `albums` ADD INDEX `albums_artist_name_index`(`artist_name`);
ALTER TABLE
    `albums` ADD INDEX `albums_user_id_index`(`user_id`);
CREATE TABLE `songs`(
    `id` VARCHAR(36) NOT NULL,
    `album_id` CHAR(26) NULL,
    `artist_id` CHAR(26) NULL,
    `owner_id` INT UNSIGNED NULL,
    `title` VARCHAR(4064) NOT NULL,
    `length` FLOAT(53) NOT NULL,
    `track` INT NULL,
    `disc` INT NOT NULL DEFAULT 1,
    `lyrics` TEXT NOT NULL,
    `path` TEXT NOT NULL,
    `hash` VARCHAR(255) NULL,
    `mtime` INT NOT NULL,
    `year` YEAR NULL,
    `storage` VARCHAR(255) NULL,
    `mime_type` VARCHAR(255) NULL,
    `file_size` BIGINT UNSIGNED NULL,
    `is_public` BOOLEAN NOT NULL DEFAULT 0,
    `artist_name` VARCHAR(255) NULL,
    `album_name` VARCHAR(255) NULL,
    `folder_id` VARCHAR(36) NULL,
    `podcast_id` VARCHAR(36) NULL,
    `episode_guid` VARCHAR(255) NULL,
    `episode_metadata` TEXT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Songs and podcast episodes (playables)';
ALTER TABLE
    `songs` ADD INDEX `songs_track_disc_index`(`track`, `disc`);
ALTER TABLE
    `songs` ADD INDEX `songs_album_id_index`(`album_id`);
ALTER TABLE
    `songs` ADD INDEX `songs_artist_id_index`(`artist_id`);
ALTER TABLE
    `songs` ADD INDEX `songs_owner_id_index`(`owner_id`);
ALTER TABLE
    `songs` ADD INDEX `songs_storage_index`(`storage`);
ALTER TABLE
    `songs` ADD INDEX `songs_is_public_index`(`is_public`);
ALTER TABLE
    `songs` ADD INDEX `songs_artist_name_index`(`artist_name`);
ALTER TABLE
    `songs` ADD INDEX `songs_album_name_index`(`album_name`);
ALTER TABLE
    `songs` ADD INDEX `songs_folder_id_index`(`folder_id`);
ALTER TABLE
    `songs` ADD INDEX `songs_podcast_id_index`(`podcast_id`);
ALTER TABLE
    `songs` ADD UNIQUE `songs_episode_guid_unique`(`episode_guid`);
CREATE TABLE `genres`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `public_id` CHAR(26) NOT NULL,
    `name` VARCHAR(255) NOT NULL
) COMMENT 'Music genres';
ALTER TABLE
    `genres` ADD UNIQUE `genres_public_id_unique`(`public_id`);
CREATE TABLE `genre_song`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `song_id` VARCHAR(36) NOT NULL,
    `genre_id` BIGINT UNSIGNED NOT NULL
) COMMENT 'Pivot: genres to songs';
ALTER TABLE
    `genre_song` ADD INDEX `genre_song_song_id_index`(`song_id`);
ALTER TABLE
    `genre_song` ADD INDEX `genre_song_genre_id_index`(`genre_id`);
CREATE TABLE `folders`(
    `id` VARCHAR(36) NOT NULL,
    `parent_id` VARCHAR(36) NULL,
    `path` TEXT NOT NULL,
    `hash` VARCHAR(32) NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Filesystem folder tree for songs';
ALTER TABLE
    `folders` ADD INDEX `folders_parent_id_index`(`parent_id`);
ALTER TABLE
    `folders` ADD UNIQUE `folders_hash_unique`(`hash`);
CREATE TABLE `transcodes`(
    `id` VARCHAR(36) NOT NULL,
    `song_id` VARCHAR(255) NOT NULL,
    `bit_rate` INT NOT NULL,
    `location` TEXT NOT NULL,
    `hash` VARCHAR(32) NOT NULL,
    `file_size` BIGINT UNSIGNED NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Transcoded song variants';
ALTER TABLE
    `transcodes` ADD UNIQUE `transcodes_song_id_bit_rate_unique`(`song_id`, `bit_rate`);
ALTER TABLE
    `transcodes` ADD INDEX `transcodes_song_id_index`(`song_id`);
CREATE TABLE `duplicate_uploads`(
    `id` CHAR(36) NOT NULL,
    `user_id` INT UNSIGNED NOT NULL,
    `existing_song_id` VARCHAR(255) NULL,
    `location` VARCHAR(255) NOT NULL,
    `storage` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Records of duplicate song upload attempts';
CREATE TABLE `radio_stations`(
    `id` CHAR(26) NOT NULL,
    `user_id` INT UNSIGNED NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `url` VARCHAR(255) NOT NULL,
    `homepage_url` VARCHAR(255) NULL,
    `logo` VARCHAR(255) NULL,
    `description` TEXT NULL,
    `is_public` BOOLEAN NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Internet radio stations';
CREATE TABLE `playlists`(
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(4064) NOT NULL,
    `description` TEXT NOT NULL,
    `rules` TEXT NULL,
    `cover` VARCHAR(255) NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'User playlists and smart playlists';
CREATE TABLE `playlist_song`(
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `playlist_id` VARCHAR(36) NOT NULL,
    `song_id` VARCHAR(36) NOT NULL,
    `user_id` INT UNSIGNED NOT NULL,
    `position` INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Pivot: playlists to songs';
ALTER TABLE
    `playlist_song` ADD INDEX `playlist_song_user_id_index`(`user_id`);
ALTER TABLE
    `playlist_song` ADD INDEX `playlist_song_position_index`(`position`);
CREATE TABLE `playlist_folders`(
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `user_id` INT UNSIGNED NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Folders grouping playlists';
CREATE TABLE `playlist_playlist_folder`(
    `folder_id` VARCHAR(36) NOT NULL,
    `playlist_id` VARCHAR(36) NOT NULL
) COMMENT 'Pivot: playlist folders to playlists';
ALTER TABLE
    `playlist_playlist_folder` ADD UNIQUE `playlist_playlist_folder_folder_id_playlist_id_unique`(`folder_id`, `playlist_id`);
CREATE TABLE `playlist_user`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `playlist_id` VARCHAR(36) NOT NULL,
    `role` VARCHAR(255) NOT NULL DEFAULT 'collaborator',
    `position` INT NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Playlist membership and collaborators (renamed from playlist_collaborators)';
CREATE TABLE `playlist_collaboration_tokens`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `playlist_id` VARCHAR(36) NOT NULL,
    `token` VARCHAR(36) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Invite tokens for playlist collaboration';
ALTER TABLE
    `playlist_collaboration_tokens` ADD UNIQUE `playlist_collaboration_tokens_token_unique`(`token`);
CREATE TABLE `podcasts`(
    `id` VARCHAR(36) NOT NULL,
    `url` VARCHAR(255) NOT NULL COMMENT 'The URL to the podcast feed',
    `link` VARCHAR(255) NOT NULL COMMENT 'The link to the podcast website',
    `title` TEXT NOT NULL,
    `image` TEXT NOT NULL,
    `author` VARCHAR(255) NULL,
    `description` TEXT NOT NULL,
    `categories` TEXT NOT NULL,
    `explicit` BOOLEAN NOT NULL,
    `language` VARCHAR(255) NOT NULL,
    `metadata` TEXT NOT NULL,
    `added_by` INT UNSIGNED NULL,
    `last_synced_at` TIMESTAMP NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Podcast feeds';
ALTER TABLE
    `podcasts` ADD UNIQUE `podcasts_url_unique`(`url`);
CREATE TABLE `podcast_user`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `podcast_id` VARCHAR(36) NOT NULL,
    `state` TEXT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Pivot: user podcast subscriptions and listening state';
CREATE TABLE `interactions`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `song_id` VARCHAR(36) NOT NULL,
    `play_count` INT NOT NULL DEFAULT 0,
    `last_played_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Per-user song play counts and last played';
ALTER TABLE
    `interactions` ADD INDEX `interactions_user_id_song_id_index`(`user_id`, `song_id`);
CREATE TABLE `favorites`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `favoriteable_id` VARCHAR(36) NOT NULL,
    `favoriteable_type` VARCHAR(255) NOT NULL DEFAULT 'playable',
    `position` INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) COMMENT 'Polymorphic user favorites (favoriteable)';
ALTER TABLE
    `favorites` ADD UNIQUE `favorites_user_id_favoriteable_id_favoriteable_type_unique`(
        `user_id`,
        `favoriteable_id`,
        `favoriteable_type`
    );
ALTER TABLE
    `favorites` ADD INDEX `favorites_user_id_favoriteable_type_index`(`user_id`, `favoriteable_type`);
ALTER TABLE
    `favorites` ADD INDEX `favorites_position_index`(`position`);
CREATE TABLE `ratings`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `rateable_id` VARCHAR(36) NOT NULL,
    `rateable_type` VARCHAR(255) NOT NULL,
    `rating` TINYINT UNSIGNED NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Polymorphic user ratings (rateable)';
ALTER TABLE
    `ratings` ADD UNIQUE `ratings_user_id_rateable_id_rateable_type_unique`(
        `user_id`,
        `rateable_id`,
        `rateable_type`
    );
ALTER TABLE
    `ratings` ADD INDEX `ratings_user_id_rateable_type_index`(`user_id`, `rateable_type`);
CREATE TABLE `embeds`(
    `id` CHAR(26) NOT NULL,
    `user_id` INT UNSIGNED NOT NULL,
    `embeddable_id` VARCHAR(36) NOT NULL,
    `embeddable_type` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'Polymorphic shareable embeds (embeddable)';
ALTER TABLE
    `embeds` ADD INDEX `embeds_embeddable_id_index`(`embeddable_id`);
CREATE TABLE `permissions`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL,
    `guard_name` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Spatie permissions';
ALTER TABLE
    `permissions` ADD UNIQUE `permissions_name_guard_name_unique`(`name`, `guard_name`);
CREATE TABLE `roles`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL,
    `guard_name` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Spatie roles';
ALTER TABLE
    `roles` ADD UNIQUE `roles_name_guard_name_unique`(`name`, `guard_name`);
CREATE TABLE `model_has_permissions`(
    `permission_id` BIGINT UNSIGNED NOT NULL,
    `model_type` VARCHAR(255) NOT NULL,
    `model_id` BIGINT UNSIGNED NOT NULL
) COMMENT 'Spatie pivot: models to permissions (polymorphic)';
ALTER TABLE
    `model_has_permissions` ADD INDEX `model_has_permissions_model_id_model_type_index`(`model_id`, `model_type`);
CREATE TABLE `model_has_roles`(
    `role_id` BIGINT UNSIGNED NOT NULL,
    `model_type` VARCHAR(255) NOT NULL,
    `model_id` INT UNSIGNED NOT NULL
) COMMENT 'Spatie pivot: models to roles (polymorphic)';
ALTER TABLE
    `model_has_roles` ADD INDEX `model_has_roles_model_id_model_type_index`(`model_id`, `model_type`);
CREATE TABLE `role_has_permissions`(
    `permission_id` BIGINT UNSIGNED NOT NULL,
    `role_id` BIGINT UNSIGNED NOT NULL
) COMMENT 'Spatie pivot: roles to permissions';
CREATE TABLE `settings`(
    `key` VARCHAR(255) NOT NULL,
    `value` TEXT NOT NULL,
    PRIMARY KEY(`key`)
) COMMENT 'Application key/value settings';
CREATE TABLE `licenses`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `key` TEXT NOT NULL,
    `hash` VARCHAR(255) NULL,
    `instance` TEXT NULL,
    `meta` TEXT NULL,
    `expires_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Koel Plus license records';
ALTER TABLE
    `licenses` ADD UNIQUE `licenses_hash_unique`(`hash`);
CREATE TABLE `queue_states`(
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `song_ids` TEXT NOT NULL,
    `current_song_id` VARCHAR(36) NULL,
    `playback_position` INT UNSIGNED NOT NULL DEFAULT 0,
    `changed_by` VARCHAR(255) NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Per-user playback queue state';
CREATE TABLE `audits`(
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `user_type` VARCHAR(255) NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `event` VARCHAR(255) NOT NULL,
    `auditable_type` VARCHAR(255) NOT NULL,
    `auditable_id` VARCHAR(255) NOT NULL,
    `old_values` TEXT NULL,
    `new_values` TEXT NULL,
    `url` TEXT NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(1023) NULL,
    `tags` VARCHAR(255) NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL
) COMMENT 'Audit log (owen-it/laravel-auditing)';
ALTER TABLE
    `audits` ADD INDEX `audits_user_id_user_type_index`(`user_id`, `user_type`);
CREATE TABLE `agent_conversations`(
    `id` VARCHAR(36) NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `title` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'AI agent chat conversations';
ALTER TABLE
    `agent_conversations` ADD INDEX `agent_conversations_user_id_updated_at_index`(`user_id`, `updated_at`);
CREATE TABLE `agent_conversation_messages`(
    `id` VARCHAR(36) NOT NULL,
    `conversation_id` VARCHAR(36) NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `agent` VARCHAR(255) NOT NULL,
    `role` VARCHAR(25) NOT NULL,
    `content` TEXT NOT NULL,
    `attachments` TEXT NOT NULL,
    `tool_calls` TEXT NOT NULL,
    `tool_results` TEXT NOT NULL,
    `usage` TEXT NOT NULL,
    `meta` TEXT NOT NULL,
    `created_at` TIMESTAMP NULL,
    `updated_at` TIMESTAMP NULL,
    PRIMARY KEY(`id`)
) COMMENT 'AI agent chat messages';
ALTER TABLE
    `agent_conversation_messages` ADD INDEX `conversation_id_user_id_updated_at_index`(
        `conversation_id`,
        `user_id`,
        `updated_at`
    );
ALTER TABLE
    `agent_conversation_messages` ADD INDEX `agent_conversation_messages_conversation_id_index`(`conversation_id`);
ALTER TABLE
    `agent_conversation_messages` ADD INDEX `agent_conversation_messages_user_id_index`(`user_id`);
ALTER TABLE
    `model_has_permissions` ADD CONSTRAINT `model_has_permissions_permission_id_foreign` FOREIGN KEY(`permission_id`) REFERENCES `permissions`(`id`);
ALTER TABLE
    `users` ADD CONSTRAINT `users_organization_id_foreign` FOREIGN KEY(`organization_id`) REFERENCES `organizations`(`id`);
ALTER TABLE
    `folders` ADD CONSTRAINT `folders_parent_id_foreign` FOREIGN KEY(`parent_id`) REFERENCES `folders`(`id`);
ALTER TABLE
    `playlist_user` ADD CONSTRAINT `playlist_user_playlist_id_foreign` FOREIGN KEY(`playlist_id`) REFERENCES `playlists`(`id`);
ALTER TABLE
    `users` ADD CONSTRAINT `users_invited_by_id_foreign` FOREIGN KEY(`invited_by_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `playlist_folders` ADD CONSTRAINT `playlist_folders_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `playlist_song` ADD CONSTRAINT `playlist_song_song_id_foreign` FOREIGN KEY(`song_id`) REFERENCES `songs`(`id`);
ALTER TABLE
    `genre_song` ADD CONSTRAINT `genre_song_genre_id_foreign` FOREIGN KEY(`genre_id`) REFERENCES `genres`(`id`);
ALTER TABLE
    `songs` ADD CONSTRAINT `songs_album_id_foreign` FOREIGN KEY(`album_id`) REFERENCES `albums`(`id`);
ALTER TABLE
    `duplicate_uploads` ADD CONSTRAINT `duplicate_uploads_existing_song_id_foreign` FOREIGN KEY(`existing_song_id`) REFERENCES `songs`(`id`);
ALTER TABLE
    `agent_conversations` ADD CONSTRAINT `agent_conversations_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `songs` ADD CONSTRAINT `songs_artist_id_foreign` FOREIGN KEY(`artist_id`) REFERENCES `artists`(`id`);
ALTER TABLE
    `interactions` ADD CONSTRAINT `interactions_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `podcast_user` ADD CONSTRAINT `podcast_user_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `queue_states` ADD CONSTRAINT `queue_states_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `role_has_permissions` ADD CONSTRAINT `role_has_permissions_permission_id_foreign` FOREIGN KEY(`permission_id`) REFERENCES `permissions`(`id`);
ALTER TABLE
    `playlist_playlist_folder` ADD CONSTRAINT `playlist_playlist_folder_folder_id_foreign` FOREIGN KEY(`folder_id`) REFERENCES `playlist_folders`(`id`);
ALTER TABLE
    `agent_conversation_messages` ADD CONSTRAINT `agent_conversation_messages_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `playlist_collaboration_tokens` ADD CONSTRAINT `playlist_collaboration_tokens_playlist_id_foreign` FOREIGN KEY(`playlist_id`) REFERENCES `playlists`(`id`);
ALTER TABLE
    `playlist_song` ADD CONSTRAINT `playlist_song_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `songs` ADD CONSTRAINT `songs_podcast_id_foreign` FOREIGN KEY(`podcast_id`) REFERENCES `podcasts`(`id`);
ALTER TABLE
    `playlist_playlist_folder` ADD CONSTRAINT `playlist_playlist_folder_playlist_id_foreign` FOREIGN KEY(`playlist_id`) REFERENCES `playlists`(`id`);
ALTER TABLE
    `artists` ADD CONSTRAINT `artists_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `themes` ADD CONSTRAINT `themes_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `albums` ADD CONSTRAINT `albums_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `favorites` ADD CONSTRAINT `favorites_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `playlist_user` ADD CONSTRAINT `playlist_user_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `queue_states` ADD CONSTRAINT `queue_states_current_song_id_foreign` FOREIGN KEY(`current_song_id`) REFERENCES `songs`(`id`);
ALTER TABLE
    `playlist_song` ADD CONSTRAINT `playlist_song_playlist_id_foreign` FOREIGN KEY(`playlist_id`) REFERENCES `playlists`(`id`);
ALTER TABLE
    `transcodes` ADD CONSTRAINT `transcodes_song_id_foreign` FOREIGN KEY(`song_id`) REFERENCES `songs`(`id`);
ALTER TABLE
    `role_has_permissions` ADD CONSTRAINT `role_has_permissions_role_id_foreign` FOREIGN KEY(`role_id`) REFERENCES `roles`(`id`);
ALTER TABLE
    `songs` ADD CONSTRAINT `songs_folder_id_foreign` FOREIGN KEY(`folder_id`) REFERENCES `folders`(`id`);
ALTER TABLE
    `radio_stations` ADD CONSTRAINT `radio_stations_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `duplicate_uploads` ADD CONSTRAINT `duplicate_uploads_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `embeds` ADD CONSTRAINT `embeds_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `albums` ADD CONSTRAINT `albums_artist_id_foreign` FOREIGN KEY(`artist_id`) REFERENCES `artists`(`id`);
ALTER TABLE
    `interactions` ADD CONSTRAINT `interactions_song_id_foreign` FOREIGN KEY(`song_id`) REFERENCES `songs`(`id`);
ALTER TABLE
    `genre_song` ADD CONSTRAINT `genre_song_song_id_foreign` FOREIGN KEY(`song_id`) REFERENCES `songs`(`id`);
ALTER TABLE
    `model_has_roles` ADD CONSTRAINT `model_has_roles_role_id_foreign` FOREIGN KEY(`role_id`) REFERENCES `roles`(`id`);
ALTER TABLE
    `podcasts` ADD CONSTRAINT `podcasts_added_by_foreign` FOREIGN KEY(`added_by`) REFERENCES `users`(`id`);
ALTER TABLE
    `podcast_user` ADD CONSTRAINT `podcast_user_podcast_id_foreign` FOREIGN KEY(`podcast_id`) REFERENCES `podcasts`(`id`);
ALTER TABLE
    `agent_conversation_messages` ADD CONSTRAINT `agent_conversation_messages_conversation_id_foreign` FOREIGN KEY(`conversation_id`) REFERENCES `agent_conversations`(`id`);
ALTER TABLE
    `songs` ADD CONSTRAINT `songs_owner_id_foreign` FOREIGN KEY(`owner_id`) REFERENCES `users`(`id`);
ALTER TABLE
    `ratings` ADD CONSTRAINT `ratings_user_id_foreign` FOREIGN KEY(`user_id`) REFERENCES `users`(`id`);