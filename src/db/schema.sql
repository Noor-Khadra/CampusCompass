-- =====================================================================
-- CampusCompass — MySQL schema (CMPS 278 project)
-- Target: MySQL 8.0.16+  (CHECK constraints are enforced from 8.0.16)
--
-- Run order:   mysql -u root -p < db/schema.sql
--              mysql -u root -p < db/seed.sql
--
-- WARNING: this script DROPS and recreates the database.
-- All timestamps are stored as UTC. In Node, create the mysql2 pool
-- with { timezone: 'Z' } so JS Dates and NOW() agree.
-- =====================================================================

DROP DATABASE IF EXISTS campus_compass;
CREATE DATABASE campus_compass
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE campus_compass;

SET time_zone = '+00:00';

-- ---------------------------------------------------------------------
-- users: accounts + role (spec #2)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  full_name      VARCHAR(100)  NOT NULL,
  email          VARCHAR(255)  NOT NULL,
  password_hash  CHAR(60)      NOT NULL,              -- bcrypt output is always 60 chars
  role           ENUM('user','admin') NOT NULL DEFAULT 'user',
  created_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT chk_users_email CHECK (email LIKE '%_@_%._%')
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- categories: Study Area, Computer Lab, Printer, Cafeteria (spec #3)
-- ---------------------------------------------------------------------
CREATE TABLE categories (
  id    TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code  VARCHAR(30)  NOT NULL,          -- 'study_area' — used in URLs / API
  name  VARCHAR(50)  NOT NULL,          -- 'Study Area' — shown in the UI
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_code (code),
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- condition_options: the resource-specific conditions a user may report
-- (spec #5). A cafeteria offers Short/Moderate/Long wait, a printer
-- offers Working/Out of order, etc.
--   score: 0.00 (worst) … 1.00 (best). Used by the estimator, the
--          dashboard favourable/unfavourable split and recommendations.
-- ---------------------------------------------------------------------
CREATE TABLE condition_options (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id  TINYINT UNSIGNED  NOT NULL,
  code         VARCHAR(30)       NOT NULL,      -- 'quiet', 'short_wait', ...
  label        VARCHAR(50)       NOT NULL,      -- 'Quiet', 'Short wait', ...
  score        DECIMAL(3,2)      NOT NULL,
  sort_order   TINYINT UNSIGNED  NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_condition_code  (category_id, code),
  UNIQUE KEY uq_condition_label (category_id, label),
  -- target for the composite FK in `reports` (see below)
  UNIQUE KEY uq_condition_id_category (id, category_id),
  CONSTRAINT fk_condition_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_condition_score CHECK (score BETWEEN 0 AND 1)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- buildings: used for the "preferred location or Any" filter (spec #9).
-- map_x / map_y (percent of the campus illustration, 0–100) are ready
-- for the interactive-map creative extension (spec #11); nullable.
-- ---------------------------------------------------------------------
CREATE TABLE buildings (
  id     SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name   VARCHAR(100)      NOT NULL,
  map_x  DECIMAL(5,2)      NULL,
  map_y  DECIMAL(5,2)      NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_buildings_name (name),
  CONSTRAINT chk_buildings_map CHECK (
    (map_x IS NULL AND map_y IS NULL) OR
    (map_x BETWEEN 0 AND 100 AND map_y BETWEEN 0 AND 100)
  )
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- resources: the campus directory (spec #3, #10)
-- Admins "deactivate" via is_active = 0 — rows are never deleted, so
-- report history survives.
-- ---------------------------------------------------------------------
CREATE TABLE resources (
  id            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  name          VARCHAR(120)      NOT NULL,
  category_id   TINYINT UNSIGNED  NOT NULL,
  building_id   SMALLINT UNSIGNED NOT NULL,
  location_note VARCHAR(120)      NULL,          -- 'Floor 2, room 204'
  description   TEXT              NOT NULL,
  capacity      SMALLINT UNSIGNED NULL,          -- seats; NULL for printers
  is_active     BOOLEAN           NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_resources_name_building (name, building_id),
  -- target for the composite FK in `reports`
  UNIQUE KEY uq_resources_id_category (id, category_id),
  KEY idx_resources_category_active (category_id, is_active),
  KEY idx_resources_building (building_id),
  FULLTEXT KEY ft_resources_search (name, description),
  CONSTRAINT fk_resources_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_resources_building
    FOREIGN KEY (building_id) REFERENCES buildings(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- features + resource_features: "relevant capacity/features" (spec #3)
-- and the category-relevant preference in recommendations (spec #9),
-- e.g. Study Area → power outlets; Printer → color printing.
-- ---------------------------------------------------------------------
CREATE TABLE features (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id  TINYINT UNSIGNED  NOT NULL,
  code         VARCHAR(30)       NOT NULL,
  label        VARCHAR(60)       NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_features_code (category_id, code),
  CONSTRAINT fk_features_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE resource_features (
  resource_id  INT UNSIGNED      NOT NULL,
  feature_id   SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (resource_id, feature_id),
  KEY idx_rf_feature (feature_id),
  CONSTRAINT fk_rf_resource
    FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE,
  CONSTRAINT fk_rf_feature
    FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- reports: crowdsourced observations (spec #5, #7, #10)
--
-- category_id is copied from the resource so that TWO composite foreign
-- keys can prove, inside the database, that the chosen condition belongs
-- to the resource's category:
--     (resource_id,  category_id) → resources(id, category_id)
--     (condition_id, category_id) → condition_options(id, category_id)
-- A "Long wait" condition on a printer therefore fails with a FK error
-- even if the API validation were bypassed.
-- Consequence: a resource's category cannot be changed once it has
-- reports (ON UPDATE RESTRICT) — create a new resource instead.
--
-- Reports are never deleted by expiry: after 120 minutes they simply
-- drop out of v_active_reports but stay in history.
-- Moderation hides a report (status = 'hidden') instead of deleting it.
-- ---------------------------------------------------------------------
CREATE TABLE reports (
  id                 INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  user_id            INT UNSIGNED      NOT NULL,
  resource_id        INT UNSIGNED      NOT NULL,
  category_id        TINYINT UNSIGNED  NOT NULL,
  condition_id       SMALLINT UNSIGNED NOT NULL,
  comment            VARCHAR(500)      NULL,   -- stored raw; escape on render
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status             ENUM('visible','hidden') NOT NULL DEFAULT 'visible',
  moderated_by       INT UNSIGNED      NULL,
  moderated_at       TIMESTAMP         NULL,
  moderation_reason  VARCHAR(255)      NULL,
  PRIMARY KEY (id),
  -- resource detail page + active-report window
  KEY idx_reports_resource_time (resource_id, status, created_at),
  -- 10-minute duplicate check
  KEY idx_reports_user_resource_time (user_id, resource_id, created_at),
  -- dashboard: "reports in the last 120 min"
  KEY idx_reports_time (created_at),
  CONSTRAINT fk_reports_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_reports_resource_category
    FOREIGN KEY (resource_id, category_id)
    REFERENCES resources(id, category_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_reports_condition_category
    FOREIGN KEY (condition_id, category_id)
    REFERENCES condition_options(id, category_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_reports_moderator
    FOREIGN KEY (moderated_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_reports_comment CHECK (comment IS NULL OR CHAR_LENGTH(TRIM(comment)) > 0),
  CONSTRAINT chk_reports_moderation CHECK (
    status = 'visible' OR moderated_at IS NOT NULL
  )
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- votes: community validation (spec #8, #13)
-- PRIMARY KEY (user_id, report_id) = one vote per user per report.
-- Changing a vote is an upsert:
--   INSERT INTO votes (user_id, report_id, vote) VALUES (?, ?, ?) AS new
--   ON DUPLICATE KEY UPDATE vote = new.vote;
-- Removing a vote is a DELETE.
-- ---------------------------------------------------------------------
CREATE TABLE votes (
  user_id     INT UNSIGNED NOT NULL,
  report_id   INT UNSIGNED NOT NULL,
  vote        ENUM('confirm','dispute') NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, report_id),
  KEY idx_votes_report (report_id, vote),
  CONSTRAINT fk_votes_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_votes_report
    FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- sessions: server-side session store for express-mysql-session.
-- Created here so the app's DB user doesn't need CREATE privileges.
-- (Use { createDatabaseTable: false } in the store options.)
-- ---------------------------------------------------------------------
CREATE TABLE sessions (
  session_id  VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
  expires     INT UNSIGNED NOT NULL,
  data        MEDIUMTEXT   COLLATE utf8mb4_bin,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB;

-- =====================================================================
-- Triggers: defence in depth. The API must still check these rules and
-- return friendly 4xx errors — the triggers only guarantee the database
-- never stores a violating row.
-- SQLSTATE '45000' surfaces in mysql2 as err.sqlState === '45000'.
-- =====================================================================
DELIMITER $$

-- Self-voting is impossible (spec #8).
CREATE TRIGGER trg_votes_no_self_vote_ins
BEFORE INSERT ON votes
FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM reports r
             WHERE r.id = NEW.report_id AND r.user_id = NEW.user_id) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'SELF_VOTE: users cannot vote on their own report';
  END IF;
END$$

-- A user cannot report the same resource twice within 10 minutes (spec #5).
-- Under concurrency, the API should also lock the user's row
-- (SELECT ... FROM users WHERE id = ? FOR UPDATE) inside the insert
-- transaction so two simultaneous requests are serialised.
CREATE TRIGGER trg_reports_cooldown
BEFORE INSERT ON reports
FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM reports r
             WHERE r.user_id     = NEW.user_id
               AND r.resource_id = NEW.resource_id
               AND r.created_at  > NEW.created_at - INTERVAL 10 MINUTE
               AND r.created_at <= NEW.created_at) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'DUPLICATE_REPORT: wait 10 minutes before reporting this resource again';
  END IF;
END$$

-- Reports can only be filed on active resources.
CREATE TRIGGER trg_reports_active_resource
BEFORE INSERT ON reports
FOR EACH ROW
BEGIN
  IF NOT EXISTS (SELECT 1 FROM resources WHERE id = NEW.resource_id AND is_active) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'INACTIVE_RESOURCE: this resource is not accepting reports';
  END IF;
END$$

DELIMITER ;

-- =====================================================================
-- Views used by the estimator, dashboard and recommendations.
-- The recency-weighting maths lives in Node (easier to explain/test);
-- these views just hand it clean rows.
-- =====================================================================

-- Vote totals per report (reports with no votes get 0 / 0).
CREATE VIEW v_report_votes AS
SELECT r.id AS report_id,
       COALESCE(SUM(v.vote = 'confirm'), 0) AS confirms,
       COALESCE(SUM(v.vote = 'dispute'), 0) AS disputes
FROM reports r
LEFT JOIN votes v ON v.report_id = r.id
GROUP BY r.id;

-- Reports that count for the CURRENT estimate (spec #7):
-- visible, on an active resource, and at most 120 minutes old.
-- Anything older is still in `reports` (history) but not here.
CREATE VIEW v_active_reports AS
SELECT r.id            AS report_id,
       r.resource_id,
       r.user_id,
       r.condition_id,
       co.code         AS condition_code,
       co.label        AS condition_label,
       co.score        AS condition_score,
       r.comment,
       r.created_at,
       TIMESTAMPDIFF(SECOND, r.created_at, NOW()) / 60 AS age_minutes,
       rv.confirms,
       rv.disputes
FROM reports r
JOIN resources         res ON res.id = r.resource_id AND res.is_active
JOIN condition_options co  ON co.id  = r.condition_id
JOIN v_report_votes    rv  ON rv.report_id = r.id
WHERE r.status = 'visible'
  AND r.created_at >= NOW() - INTERVAL 120 MINUTE;
