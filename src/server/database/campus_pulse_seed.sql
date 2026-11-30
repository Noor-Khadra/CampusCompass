-- CMPS 278: Campus Pulse — illustrative resource seed data
-- Run AFTER campus_pulse_schema.sql.
-- These are SAMPLE DEMO entries inspired by campus settings; verify actual
-- buildings, availability, capacity and features before presenting them as facts.
USE campus_pulse;

-- Each category has >=3 seeded resources, total 12.
-- INSERT IGNORE + UNIQUE(name,building) makes this safe to rerun without duplicates.
INSERT IGNORE INTO resources (name, category, building, description, capacity, features) VALUES
('Jafet Library Silent Study', 'study_area', 'Jafet Library', 'Individual quiet-study area for focused reading.', 45, 'Power outlets; quiet seating'),
('Jafet Library Group Study', 'study_area', 'Jafet Library', 'Tables for small student groups and collaborative work.', 32, 'Group tables; Wi-Fi'),
('West Hall Study Lounge', 'study_area', 'West Hall', 'Flexible seating area for students between classes.', 28, 'Tables; seating'),
('Engineering Computer Lab', 'computer_lab', 'Engineering Building', 'Computers for coursework and assignments.', 30, 'Desktop computers; power outlets'),
('Computer Science Lab', 'computer_lab', 'Science Building', 'Computer workstations for programming practice.', 24, 'Programming workstations; monitors'),
('Business Computer Lab', 'computer_lab', 'Business Building', 'Computer stations for student projects.', 22, 'Desktop computers; Wi-Fi'),
('Jafet Ground Floor Printer', 'printer', 'Jafet Library', 'Printer access point near student study spaces.', NULL, 'Black-and-white printing'),
('West Hall Printer', 'printer', 'West Hall', 'Campus printing point for student documents.', NULL, 'Printing'),
('Engineering Printer Station', 'printer', 'Engineering Building', 'Printing station for coursework and handouts.', NULL, 'Printing'),
('West Hall Cafeteria', 'cafeteria', 'West Hall', 'Food and drink service for students.', NULL, 'Food; drinks'),
('Campus Center Café', 'cafeteria', 'Campus Center', 'Informal spot to get refreshments between classes.', NULL, 'Coffee; snacks'),
('Engineering Café', 'cafeteria', 'Engineering Building', 'Small student café and seating area.', NULL, 'Coffee; light food');

-- Do NOT seed a user with a plaintext password or a known default admin password.
-- Register through the application so bcrypt/argon2 hashes the password.
-- A developer can promote a registered account during setup, for example:
-- UPDATE users SET role='admin' WHERE email='your-tested-admin@example.com';
