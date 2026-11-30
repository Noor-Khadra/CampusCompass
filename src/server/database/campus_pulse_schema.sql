-- CMPS 278: Campus Pulse — core MySQL schema
-- Target: MySQL 8.0+
-- This creates only the FOUR core tables shown in the team's ER diagram.
-- Run this file BEFORE campus_pulse_seed.sql.

CREATE DATABASE IF NOT EXISTS campus_pulse
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE campus_pulse;

-- 1. USERS: credentials and roles (regular vs admin)
CREATE TABLE IF NOT EXISTS users (
    user_id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
    username      VARCHAR(60)  NOT NULL,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_username (username),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- 2. RESOURCES: at least 12 seeded, in the four required categories
-- Features are kept as simple text for a beginner-friendly project.
CREATE TABLE IF NOT EXISTS resources (
    resource_id  INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name         VARCHAR(120) NOT NULL,
    category     ENUM('study_area', 'computer_lab', 'printer', 'cafeteria') NOT NULL,
    building     VARCHAR(120) NOT NULL,
    description  TEXT NOT NULL,
    capacity     INT UNSIGNED NULL,  -- NULL for printers or resources without a meaningful capacity
    features     VARCHAR(255) NULL,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (resource_id),
    UNIQUE KEY uq_resources_name_building (name, building),
    KEY idx_resources_active_category (is_active, category),
    KEY idx_resources_building (building)
) ENGINE=InnoDB;

-- 3. REPORTS: crowdsourced observations, timestamps and moderation flag
-- A report is NEVER deleted simply because it is over 120 minutes old.
CREATE TABLE IF NOT EXISTS reports (
    report_id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id      INT UNSIGNED NOT NULL,
    resource_id  INT UNSIGNED NOT NULL,
    `condition`  VARCHAR(32) NOT NULL,
    comment      TEXT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_hidden    BOOLEAN NOT NULL DEFAULT FALSE, -- admin moderation
    PRIMARY KEY (report_id),
    CONSTRAINT fk_reports_user FOREIGN KEY (user_id)
        REFERENCES users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_reports_resource FOREIGN KEY (resource_id)
        REFERENCES resources (resource_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    KEY idx_reports_resource_time (resource_id, created_at),
    KEY idx_reports_user_resource_time (user_id, resource_id, created_at),
    KEY idx_reports_hidden_time (is_hidden, created_at)
) ENGINE=InnoDB;

-- 4. VOTES: one active confirm/dispute vote per user/report
CREATE TABLE IF NOT EXISTS votes (
    vote_id     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id     INT UNSIGNED NOT NULL,
    report_id   INT UNSIGNED NOT NULL,
    vote_type   ENUM('confirm', 'dispute') NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (vote_id),
    UNIQUE KEY uq_votes_one_per_user_report (user_id, report_id),
    CONSTRAINT fk_votes_user FOREIGN KEY (user_id)
        REFERENCES users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_votes_report FOREIGN KEY (report_id)
        REFERENCES reports (report_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    KEY idx_votes_report_type (report_id, vote_type)
) ENGINE=InnoDB;

-- IMPORTANT: These conditions CANNOT be handled by basic constraints alone:
-- * 10-minute cooldown per user and resource: enforce atomically in Express.
-- * User cannot vote on own report: check report.user_id vs session.user_id in Express.
-- * Condition allowed for resource category: validate on the server.
-- * Expire after 120 min: exclude old reports in LIVE calculations, keep history.
-- * Unknown status: determine from zero eligible live reports.
-- * Secure sessions, password hashing and safe comment rendering: Express/browser.
-- * Do not trust role or user IDs supplied by the client.
