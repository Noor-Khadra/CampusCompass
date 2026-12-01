-- =====================================================================
-- CampusCompass — seed data
-- Run AFTER schema.sql:   mysql -u root -p < db/seed.sql
--
-- Demo accounts (bcrypt cost 10):
--   admin@campuscompass.test   Admin@278     (admin)
--   lina@mail.aub.edu          Student@278   (user)
--   karim@mail.aub.edu         Student@278   (user)
--   maya@mail.aub.edu          Student@278   (user)
--   omar@mail.aub.edu          Student@278   (user)
--
-- Report times are relative to NOW(), so the demo scenarios are fresh
-- every time you re-run schema.sql + seed.sql (e.g. right before
-- recording the demo video).
-- =====================================================================
USE campus_compass;
SET time_zone = '+00:00';

-- ---------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------
INSERT INTO users (id, full_name, email, password_hash, role) VALUES
 (1, 'Site Admin',   'admin@campuscompass.test', '$2b$10$D8h7Ut2dFNKBhuRFO4DNTec0fr4nVgjizrOvmZd8/MCrb5IQRT6H2', 'admin'),
 (2, 'Lina Haddad',  'lina@mail.aub.edu',        '$2b$10$eeO23Y0Sb2CZxZ7Sy9b4mu8viQ9E5WSs/WjNHoQjQVhuQcKt2CEqy', 'user'),
 (3, 'Karim Nassar', 'karim@mail.aub.edu',       '$2b$10$eeO23Y0Sb2CZxZ7Sy9b4mu8viQ9E5WSs/WjNHoQjQVhuQcKt2CEqy', 'user'),
 (4, 'Maya Khoury',  'maya@mail.aub.edu',        '$2b$10$eeO23Y0Sb2CZxZ7Sy9b4mu8viQ9E5WSs/WjNHoQjQVhuQcKt2CEqy', 'user'),
 (5, 'Omar Saleh',   'omar@mail.aub.edu',        '$2b$10$eeO23Y0Sb2CZxZ7Sy9b4mu8viQ9E5WSs/WjNHoQjQVhuQcKt2CEqy', 'user');

-- ---------------------------------------------------------------------
-- Categories and their resource-specific conditions
-- ---------------------------------------------------------------------
INSERT INTO categories (id, code, name) VALUES
 (1, 'study_area',   'Study Area'),
 (2, 'computer_lab', 'Computer Lab'),
 (3, 'printer',      'Printer'),
 (4, 'cafeteria',    'Cafeteria');

INSERT INTO condition_options (id, category_id, code, label, score, sort_order) VALUES
 -- Study Area
 ( 1, 1, 'quiet',         'Quiet',            1.00, 1),
 ( 2, 1, 'moderate',      'Moderate',         0.60, 2),
 ( 3, 1, 'crowded',       'Crowded',          0.25, 3),
 ( 4, 1, 'full',          'Full',             0.00, 4),
 -- Computer Lab
 ( 5, 2, 'many_free',     'Many seats free',  1.00, 1),
 ( 6, 2, 'few_free',      'Few seats free',   0.50, 2),
 ( 7, 2, 'full',          'Full',             0.00, 3),
 -- Printer
 ( 8, 3, 'working',       'Working',          1.00, 1),
 ( 9, 3, 'long_queue',    'Long queue',       0.60, 2),
 (10, 3, 'low_supplies',  'Low paper/toner',  0.35, 3),
 (11, 3, 'out_of_order',  'Out of order',     0.00, 4),
 -- Cafeteria
 (12, 4, 'short_wait',    'Short wait',       1.00, 1),
 (13, 4, 'moderate_wait', 'Moderate wait',    0.50, 2),
 (14, 4, 'long_wait',     'Long wait',        0.00, 3);

-- ---------------------------------------------------------------------
-- Buildings (map_x / map_y = % position on a campus illustration)
-- ---------------------------------------------------------------------
INSERT INTO buildings (id, name, map_x, map_y) VALUES
 (1, 'Jafet Library',                    42.0, 38.0),
 (2, 'Nicely Hall',                      55.0, 30.0),
 (3, 'Bechtel Engineering',              70.0, 55.0),
 (4, 'Irani Oxy Engineering Complex',    78.0, 68.0),
 (5, 'West Hall',                        30.0, 50.0),
 (6, 'College Hall',                     48.0, 22.0),
 (7, 'Charles Hostler Student Center',   20.0, 80.0);

-- ---------------------------------------------------------------------
-- Features (category-relevant, used as recommendation preferences)
-- ---------------------------------------------------------------------
INSERT INTO features (id, category_id, code, label) VALUES
 ( 1, 1, 'outlets',      'Power outlets'),
 ( 2, 1, 'whiteboard',   'Whiteboards'),
 ( 3, 1, 'group_tables', 'Group tables'),
 ( 4, 1, 'silent_zone',  'Silent zone'),
 ( 5, 2, 'eng_software', 'Engineering software (MATLAB, AutoCAD)'),
 ( 6, 2, 'mac',          'Mac computers'),
 ( 7, 2, 'room_printer', 'Printer in room'),
 ( 8, 3, 'color',        'Color printing'),
 ( 9, 3, 'duplex',       'Double-sided'),
 (10, 3, 'scanner',      'Scanner'),
 (11, 4, 'vegetarian',   'Vegetarian options'),
 (12, 4, 'indoor',       'Indoor seating'),
 (13, 4, 'outdoor',      'Outdoor seating'),
 (14, 4, 'coffee',       'Specialty coffee');

-- ---------------------------------------------------------------------
-- Resources (16 total: 5 study areas, 3 labs, 4 printers, 4 cafeterias;
-- one printer is deactivated to demo the admin "deactivate" function)
-- ---------------------------------------------------------------------
INSERT INTO resources (id, name, category_id, building_id, location_note, description, capacity, is_active) VALUES
 ( 1, 'Main Reading Hall',        1, 1, 'Ground floor',       'Large reading hall with long tables and natural light. Silent study expected.', 180, TRUE),
 ( 2, 'Group Study Rooms',        1, 1, 'Floor 3',            'Six bookable rooms for group work, each with a whiteboard and screen.',          40, TRUE),
 ( 3, 'Nicely Study Lounge',      1, 2, 'Floor 1, east wing', 'Casual lounge with sofas and shared tables between classes.',                     35, TRUE),
 ( 4, 'IOEC Collaborative Space', 1, 4, 'Floor 2 atrium',     'Open-plan space for engineering project teams, with movable tables.',            60, TRUE),
 ( 5, 'West Hall Quiet Room',     1, 5, 'Room 210',           'Small silent room for individual study. No phone calls.',                         25, TRUE),
 ( 6, 'CAD Lab',                  2, 3, 'Room 405',           'Workstations with engineering and design software installed.',                   30, TRUE),
 ( 7, 'Nicely Computer Lab',      2, 2, 'Room 112',           'General-purpose Windows lab open to all students.',                              45, TRUE),
 ( 8, 'Jafet Mac Lab',            2, 1, 'Floor 2',            'iMacs for media and design coursework.',                                         20, TRUE),
 ( 9, 'Jafet Ground Floor Printer', 3, 1, 'Near the entrance', 'High-volume printer with color and scanning. Pay with student ID.',            NULL, TRUE),
 (10, 'Nicely Hall Printer',      3, 2, 'Corridor, floor 1',  'Black-and-white double-sided printer.',                                         NULL, TRUE),
 (11, 'Bechtel Printer',          3, 3, 'Floor 4 hallway',    'Printer and scanner next to the CAD Lab.',                                      NULL, TRUE),
 (12, 'West Hall Printer',        3, 5, 'Lobby',              'Color printer. Currently removed for maintenance.',                             NULL, FALSE),
 (13, 'Hostler Food Court',       4, 7, 'Ground floor',       'Main food court with several counters and large indoor seating.',               200, TRUE),
 (14, 'West Hall Cafe',           4, 5, 'Ground floor',       'Coffee, sandwiches and pastries.',                                               50, TRUE),
 (15, 'College Hall Kiosk',       4, 6, 'Outdoor terrace',    'Grab-and-go kiosk with coffee and snacks.',                                     NULL, TRUE),
 (16, 'IOEC Cafeteria',           4, 4, 'Ground floor',       'Hot meals and salads, indoor and outdoor seating.',                              80, TRUE);

INSERT INTO resource_features (resource_id, feature_id) VALUES
 (1,1),(1,4),
 (2,1),(2,2),(2,3),
 (3,1),(3,3),
 (4,1),(4,2),(4,3),
 (5,4),
 (6,5),(6,7),
 (7,7),
 (8,6),
 (9,8),(9,9),(9,10),
 (10,9),
 (11,9),(11,10),
 (12,8),
 (13,11),(13,12),
 (14,12),(14,14),
 (15,13),(15,14),
 (16,11),(16,12),(16,13);

-- ---------------------------------------------------------------------
-- Reports
-- Inserted through a staging table so that category_id and condition_id
-- are looked up from codes (no chance of a hand-typed mismatch) and so
-- that report ids equal `seq` (votes below refer to them).
--
-- Demo scenarios built in:
--   r1  Main Reading Hall: 5-min "Quiet" vs 80-min "Crowded"   (spec #7)
--       + a 130-min "Full" that is history only                (spec #14)
--   r9  Jafet printer: "Working", 6 minutes ago                (spec #4)
--   r5  West Hall Quiet Room: only a 125-min report → Unknown  (spec #7/#14)
--   r3, r7, r8, r15: no reports at all → Unknown
--   r10 Nicely printer: older "Out of order" disputed, newer "Working"
--   r13 Hostler: comment containing <script> → must render as text (spec #12)
--   seq 10: hidden by an admin (moderation, spec #10)
-- ---------------------------------------------------------------------
CREATE TEMPORARY TABLE seed_reports (
  seq          INT PRIMARY KEY,
  user_id      INT UNSIGNED,
  resource_id  INT UNSIGNED,
  cond_code    VARCHAR(30),
  mins_ago     INT,
  comment      VARCHAR(500)
);

INSERT INTO seed_reports VALUES
 ( 1, 2,  1, 'quiet',         5,   'Almost silent, plenty of seats by the windows.'),
 ( 2, 3,  1, 'crowded',       80,  'Midterm crowd, hard to find a seat.'),
 ( 3, 4,  1, 'full',          130, 'No seats left at all.'),
 ( 4, 5,  9, 'working',       6,   'Printed 20 pages, no issues.'),
 ( 5, 2, 13, 'long_wait',     15,  'Queue goes past the door.'),
 ( 6, 4, 13, 'moderate_wait', 40,  '<script>alert("xss")</script> Line is okay, about 10 min.'),
 ( 7, 3,  5, 'quiet',         125, 'Totally quiet.'),
 ( 8, 5,  2, 'crowded',       20,  'All group rooms are taken.'),
 ( 9, 3,  2, 'moderate',      25,  NULL),
 (10, 4,  2, 'quiet',         50,  'BUY CHEAP COURSE NOTES — DM me!!!'),
 (11, 4,  4, 'moderate',      10,  NULL),
 (12, 2,  4, 'quiet',         55,  'Nobody here after the 11am classes.'),
 (13, 3,  6, 'few_free',      30,  'About 5 machines free.'),
 (14, 2,  6, 'many_free',     95,  NULL),
 (15, 4, 10, 'out_of_order',  45,  'Paper jam error on the screen.'),
 (16, 5, 10, 'working',       8,   'Fixed — printing fine now.'),
 (17, 2, 11, 'low_supplies',  35,  'Toner very faint.'),
 (18, 3, 14, 'short_wait',    4,   NULL),
 (19, 5, 14, 'short_wait',    18,  'Barely anyone in line.'),
 (20, 5, 16, 'long_wait',     70,  'Lunch rush.'),
 (21, 2, 16, 'moderate_wait', 200, NULL);

INSERT INTO reports (id, user_id, resource_id, category_id, condition_id, comment, created_at)
SELECT s.seq, s.user_id, s.resource_id, res.category_id, co.id, s.comment,
       NOW() - INTERVAL s.mins_ago MINUTE
FROM seed_reports s
JOIN resources res        ON res.id = s.resource_id
JOIN condition_options co ON co.category_id = res.category_id AND co.code = s.cond_code
ORDER BY s.seq;

DROP TEMPORARY TABLE seed_reports;

-- Moderation example: admin hid the spam report.
UPDATE reports
SET status = 'hidden',
    moderated_by = 1,
    moderated_at = NOW() - INTERVAL 45 MINUTE,
    moderation_reason = 'Advertising / spam'
WHERE id = 10;

-- ---------------------------------------------------------------------
-- Votes (nobody votes on their own report — the trigger would refuse)
-- ---------------------------------------------------------------------
INSERT INTO votes (user_id, report_id, vote) VALUES
 (4,  1, 'confirm'),   -- Maya confirms Lina's "Quiet"
 (5,  2, 'dispute'),   -- Omar disputes Karim's "Crowded"
 (2,  4, 'confirm'),   -- Lina confirms Omar's "Working"
 (3,  5, 'confirm'),   -- Hostler "Long wait": 2 confirms, 1 dispute
 (5,  5, 'confirm'),
 (4,  5, 'dispute'),
 (2, 15, 'dispute'),   -- Nicely printer "Out of order": 2 disputes
 (3, 15, 'dispute'),
 (2, 16, 'confirm'),   -- …and its newer "Working" is confirmed
 (4, 19, 'confirm');   -- West Hall Cafe "Short wait" confirmed


-- ---------------------------------------------------------------------
-- History for the trend graphs (creative extension, spec #11).
-- 14 past days of generated reports between 08:00 and 18:00 Beirut time
-- (06:00–16:00 UTC). Busyness depends on:
--   * hour  : lunchtime (12:00–14:00 Beirut) is the busiest
--   * weekday: Monday–Thursday busier, Friday–Sunday calmer
--   * category: printers are usually fine, cafeterias get the worst rushes
-- All of these are older than 120 minutes, so they appear in history and
-- trends but never in the current status calculation.
-- ---------------------------------------------------------------------
INSERT INTO reports (user_id, resource_id, category_id, condition_id, comment, created_at)
WITH RECURSIVE
  days  (d) AS (SELECT 1 UNION ALL SELECT d + 1 FROM days  WHERE d < 14),
  slots (s) AS (SELECT 0 UNION ALL SELECT s + 1 FROM slots WHERE s < 10),
  plan AS (
    SELECT res.id AS resource_id, res.category_id, d, s,
           LEAST(3, GREATEST(0,
               CASE s WHEN 0 THEN 0 WHEN 1 THEN 0 WHEN 2 THEN 1 WHEN 3 THEN 1 WHEN 4 THEN 2
                      WHEN 5 THEN 3 WHEN 6 THEN 3 WHEN 7 THEN 2 WHEN 8 THEN 1 WHEN 9 THEN 1 ELSE 0 END
             + CASE DAYOFWEEK(CURDATE() - INTERVAL d DAY)
                 WHEN 1 THEN -2 WHEN 7 THEN -2 WHEN 6 THEN -1 WHEN 3 THEN 1 WHEN 4 THEN 1 ELSE 0 END
             + CASE res.category_id WHEN 3 THEN -1 WHEN 4 THEN 1 ELSE 0 END
             + CAST((res.id * 3 + d * 5 + s * 7) MOD 3 AS SIGNED) - 1)) AS busy,
           (SELECT COUNT(*) FROM condition_options co WHERE co.category_id = res.category_id) AS n
    FROM resources res CROSS JOIN days CROSS JOIN slots
    WHERE res.is_active AND (res.id + d + s) MOD 3 <> 0
  )
SELECT 2 + ((p.resource_id + p.d + p.s) MOD 4) AS user_id,
       p.resource_id, p.category_id, co.id, NULL,
       TIMESTAMP(CURDATE() - INTERVAL p.d DAY) + INTERVAL (6 + p.s) HOUR
         + INTERVAL ((p.resource_id * 7 + p.d * 11) MOD 55) MINUTE
FROM plan p
JOIN condition_options co
  ON co.category_id = p.category_id
 AND co.sort_order  = 1 + ROUND(p.busy * (p.n - 1) / 3);

-- Keep AUTO_INCREMENT clean after explicit ids
ALTER TABLE users     AUTO_INCREMENT = 6;
ALTER TABLE resources AUTO_INCREMENT = 17;
-- (reports: the history rows above already moved AUTO_INCREMENT past 21)
