-- ============================================================================
-- Diaspark Hiring - MySQL 8.x Seed Data (generated from app.database.seed)
-- Run AFTER database/mysql_schema.sql in MySQL Workbench or mysql CLI.
-- Local demo accounts (change passwords before any shared/prod use!):
--   SUPER_ADMIN : admin@example.com
--   HR_ADMIN    : hr@example.com
--   EXAMINER    : examiner@example.com
--   INTERVIEWER : interviewer@example.com
--   STUDENT     : candidate1@example.com, candidate2@example.com
--   Password    : Dk!HcKvAxHRJMD2
-- ============================================================================

USE `DisparkHiring`;
SET FOREIGN_KEY_CHECKS = 0;

-- colleges (2 rows)
INSERT IGNORE INTO `colleges` (`id`, `name`, `code`, `city`, `state`, `address`, `tpo_name`, `tpo_email`, `tpo_phone`, `is_active`, `created_at`, `updated_at`) VALUES (1, 'Shri Govindram Seksaria Institute of Technology and Science', 'SGSITS', 'Indore', 'Madhya Pradesh', NULL, 'Demo Contact One', 'contact1@example.com', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `colleges` (`id`, `name`, `code`, `city`, `state`, `address`, `tpo_name`, `tpo_email`, `tpo_phone`, `is_active`, `created_at`, `updated_at`) VALUES (2, 'Institute of Engineering and Technology, DAVV', 'IET-DAVV', 'Indore', 'Madhya Pradesh', NULL, 'Demo Contact Two', 'contact2@example.com', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- examination_categories (11 rows)
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (1, 'Quantitative Aptitude', 'quantitative-aptitude', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (2, 'Logical Reasoning', 'logical-reasoning', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (3, 'Verbal Ability', 'verbal-ability', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (4, 'Programming Fundamentals', 'programming-fundamentals', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (5, 'C Programming', 'c-programming', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (6, 'C++', 'cpp', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (7, 'Python', 'python', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (8, 'Java', 'java', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (9, 'SQL and DBMS', 'sql-and-dbms', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (10, 'Computer Science Fundamentals', 'computer-science-fundamentals', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_categories` (`id`, `name`, `slug`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (11, 'Technical Aptitude', 'technical-aptitude', NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- permissions (12 rows)
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (1, 'dashboard:view', 'View Admin Dashboard', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (2, 'user_management:manage', 'Create and manage candidate accounts', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (3, 'admin_management:manage', 'Create and manage admin/examiner accounts', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (4, 'exam_management:manage', 'Create and manage examinations', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (5, 'exam_management:assigned', 'Manage assigned examinations', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (6, 'question_management:manage', 'Manage question bank', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (7, 'proctoring:manage', 'Edit proctoring & security settings', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (8, 'proctoring:view', 'View proctoring & security settings', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (9, 'results:manage', 'View and review examination results', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (10, 'results:assigned', 'View results for assigned examinations', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (11, 'student:exams', 'Access assigned student examinations', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `permissions` (`id`, `permission_name`, `description`, `created_at`, `updated_at`) VALUES (12, 'interviews:assigned', 'Conduct assigned candidate interviews', '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- roles (5 rows)
INSERT IGNORE INTO `roles` (`id`, `name`, `display_name`, `description`, `permissions_json`, `created_at`, `updated_at`) VALUES (1, 'SUPER_ADMIN', 'Super Admin', NULL, '["*"]', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `roles` (`id`, `name`, `display_name`, `description`, `permissions_json`, `created_at`, `updated_at`) VALUES (2, 'HR_ADMIN', 'HR / Recruitment Admin', NULL, '["hr:*"]', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `roles` (`id`, `name`, `display_name`, `description`, `permissions_json`, `created_at`, `updated_at`) VALUES (3, 'INTERVIEWER', 'Interviewer / Evaluator', NULL, '["interviews:assigned"]', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `roles` (`id`, `name`, `display_name`, `description`, `permissions_json`, `created_at`, `updated_at`) VALUES (4, 'STUDENT', 'Student', NULL, '["student:self"]', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `roles` (`id`, `name`, `display_name`, `description`, `permissions_json`, `created_at`, `updated_at`) VALUES (5, 'EXAMINER', 'Examiner', NULL, '["exam_management:assigned","question_management:manage","proctoring:view","results:assigned"]', '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- role_permissions (26 rows)
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (1, 1, 1, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (2, 1, 2, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (3, 1, 3, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (4, 1, 4, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (5, 1, 5, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (6, 1, 6, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (7, 1, 7, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (8, 1, 8, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (9, 1, 9, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (10, 1, 10, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (11, 1, 11, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (12, 1, 12, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (13, 2, 1, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (14, 2, 2, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (15, 2, 4, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (16, 2, 6, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (17, 2, 7, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (18, 2, 8, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (19, 2, 9, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (20, 5, 1, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (21, 5, 5, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (22, 5, 6, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (23, 5, 8, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (24, 5, 10, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (25, 3, 12, '2026-12-23 17:32:24', '2026-12-23 17:32:24');
INSERT IGNORE INTO `role_permissions` (`id`, `role_id`, `permission_id`, `created_at`, `updated_at`) VALUES (26, 4, 11, '2026-12-23 17:32:24', '2026-12-23 17:32:24');

-- users (6 rows)
INSERT IGNORE INTO `users` (`id`, `role_id`, `full_name`, `email`, `mobile`, `password_hash`, `employee_code`, `department`, `account_status`, `created_by`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES (1, 1, 'Demo Super Admin', 'admin@example.com', '0000000001', '$argon2id$v=19$m=65536,t=3,p=4$u6TujH7wzOZOpa4dQpyqJw$Uyk1Q4HA4aXwZj7J6UyCkHTRP/exhro2PyHU8beE3PQ', 'DEMO-001', 'Administration', 'ACTIVE', NULL, 1, NULL, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `users` (`id`, `role_id`, `full_name`, `email`, `mobile`, `password_hash`, `employee_code`, `department`, `account_status`, `created_by`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES (2, 2, 'Demo HR Admin', 'hr@example.com', '0000000002', '$argon2id$v=19$m=65536,t=3,p=4$jH33Vnrhl7CK6huOAQMasA$8l9WB9rhmhRN/8FIKYByFhEn16iBBAz+ed9cGyfwINg', 'DEMO-042', 'Recruitment', 'ACTIVE', NULL, 1, NULL, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `users` (`id`, `role_id`, `full_name`, `email`, `mobile`, `password_hash`, `employee_code`, `department`, `account_status`, `created_by`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES (3, 3, 'Demo Interviewer', 'interviewer@example.com', '0000000004', '$argon2id$v=19$m=65536,t=3,p=4$0BgkP9ZnIGrSTpcYyx+seQ$2t6J3MDFOAKdJV55KRxHFvGVCnrK5ftQ33l4DqOPj6E', 'DEMO-118', 'Engineering', 'ACTIVE', NULL, 1, NULL, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `users` (`id`, `role_id`, `full_name`, `email`, `mobile`, `password_hash`, `employee_code`, `department`, `account_status`, `created_by`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES (4, 4, 'Candidate One', 'candidate1@example.com', '0000000011', '$argon2id$v=19$m=65536,t=3,p=4$cCCPpCemz5NrTxROpfVWxA$2SzC1Ia5M7xBL6O8d9cMqA4WWOcKdINXn64iF4TnbPs', NULL, NULL, 'ACTIVE', NULL, 1, NULL, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `users` (`id`, `role_id`, `full_name`, `email`, `mobile`, `password_hash`, `employee_code`, `department`, `account_status`, `created_by`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES (5, 4, 'Candidate Two', 'candidate2@example.com', '0000000012', '$argon2id$v=19$m=65536,t=3,p=4$ipM96JIL0WNWOdAA3jnMtg$VqTJy7uQemA7dRYhdaQ+cjDO+UYpNA0L6lXOhVu9WhQ', NULL, NULL, 'ACTIVE', NULL, 1, NULL, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `users` (`id`, `role_id`, `full_name`, `email`, `mobile`, `password_hash`, `employee_code`, `department`, `account_status`, `created_by`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES (6, 5, 'Demo Examiner', 'examiner@example.com', '0000000003', '$argon2id$v=19$m=65536,t=3,p=4$TtHyN/YIPfwrvaEbjrnsnw$FFWZ6UQJymPWj73AD6Jg96uhZBloWlNUl8klmo13nb0', 'DEMO-150', 'Assessment', 'ACTIVE', NULL, 1, NULL, '2026-12-23 17:32:24', '2026-12-23 17:32:24');

-- campus_drives (1 rows)
INSERT IGNORE INTO `campus_drives` (`id`, `drive_code`, `title`, `description`, `drive_date`, `location`, `eligible_branches_json`, `eligible_years_json`, `registration_limit`, `rounds_config_json`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (1, 'DSP-IND-2026', 'Diaspark Campus Recruitment Drive 2026', 'Graduate Engineer Trainee campus drive for partner engineering colleges.', '2026-12-28', 'Diaspark Indore Campus / Online', '["Computer Science", "Information Technology"]', '["Final Year"]', 500, '["Online Aptitude Assessment", "Technical Interview", "HR Round"]', 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- interviewers (1 rows)
INSERT IGNORE INTO `interviewers` (`id`, `user_id`, `designation`, `expertise_areas`, `is_available`, `created_at`, `updated_at`) VALUES (1, 3, 'Principal Software Engineer', 'Python, FastAPI, SQL Server, System Design', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- questions (6 rows)
INSERT IGNORE INTO `questions` (`id`, `category_id`, `question_text`, `difficulty`, `marks`, `negative_marks`, `explanation`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (1, 1, 'A train running at 72 km/hr crosses a pole in 15 seconds. What is the length of the train?', 'EASY', 2.00, 0.50, NULL, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `questions` (`id`, `category_id`, `question_text`, `difficulty`, `marks`, `negative_marks`, `explanation`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (2, 2, 'Find the next number in the series: 3, 9, 27, 81, ?', 'EASY', 2.00, 0.50, NULL, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `questions` (`id`, `category_id`, `question_text`, `difficulty`, `marks`, `negative_marks`, `explanation`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (3, 3, 'Choose the word most nearly opposite in meaning to \'EPHEMERAL\'.', 'MEDIUM', 2.00, 0.50, NULL, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `questions` (`id`, `category_id`, `question_text`, `difficulty`, `marks`, `negative_marks`, `explanation`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (4, 7, 'What is the average time complexity of looking up a key in a Python dictionary?', 'EASY', 2.00, 0.50, NULL, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `questions` (`id`, `category_id`, `question_text`, `difficulty`, `marks`, `negative_marks`, `explanation`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (5, 9, 'Which SQL isolation level prevents dirty reads, non-repeatable reads, and phantom reads?', 'HARD', 2.00, 0.50, NULL, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `questions` (`id`, `category_id`, `question_text`, `difficulty`, `marks`, `negative_marks`, `explanation`, `is_active`, `created_by`, `created_at`, `updated_at`) VALUES (6, 10, 'Which CPU scheduling algorithm may cause starvation for long-running processes?', 'MEDIUM', 2.00, 0.50, NULL, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- students (2 rows)
INSERT IGNORE INTO `students` (`id`, `user_id`, `college_id`, `student_code`, `registration_number`, `full_name`, `email`, `mobile_number`, `branch`, `academic_year`, `graduation_year`, `cgpa`, `semester`, `marks_10th`, `marks_12th`, `resume_url`, `is_active`, `created_at`, `updated_at`) VALUES (1, 4, 1, 'DEMO-2026-001', 'DEMO-REG-001', 'Candidate One', 'candidate1@example.com', '0000000011', 'Computer Science', 'Final Year', 2026, 8.65, '8th', 91.20, 89.40, NULL, 1, '2025-12-30 00:00:00', '2026-12-23 17:32:23');
INSERT IGNORE INTO `students` (`id`, `user_id`, `college_id`, `student_code`, `registration_number`, `full_name`, `email`, `mobile_number`, `branch`, `academic_year`, `graduation_year`, `cgpa`, `semester`, `marks_10th`, `marks_12th`, `resume_url`, `is_active`, `created_at`, `updated_at`) VALUES (2, 5, 2, 'DEMO-2026-002', 'DEMO-REG-002', 'Candidate Two', 'candidate2@example.com', '0000000012', 'Information Technology', 'Final Year', 2026, 8.90, '8th', 93.00, 90.50, NULL, 1, '2025-12-30 00:00:00', '2026-12-23 17:32:23');

-- drive_colleges (2 rows)
INSERT IGNORE INTO `drive_colleges` (`id`, `drive_id`, `college_id`, `created_at`, `updated_at`) VALUES (1, 1, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `drive_colleges` (`id`, `drive_id`, `college_id`, `created_at`, `updated_at`) VALUES (2, 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- examinations (1 rows)
INSERT IGNORE INTO `examinations` (`id`, `drive_id`, `title`, `exam_code`, `description`, `instructions`, `duration_minutes`, `total_questions`, `total_marks`, `passing_marks`, `start_window`, `end_window`, `paper_file_name`, `paper_file_path`, `status`, `is_published`, `created_by`, `created_at`, `updated_at`) VALUES (1, 1, 'Diaspark Aptitude & Technical Assessment - Round 1', 'EXAM-DSP-2026-R1', 'Combined quantitative, logical, verbal, and core technical screening test.', '1. Do not switch tabs or exit fullscreen.\n2. Negative marking of 0.5 applies per wrong answer.', 30, 6, 12.00, 6.00, '2026-12-22 17:32:23', '2027-12-23 17:32:23', NULL, NULL, 'PUBLISHED', 1, 2, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- interview_rounds (1 rows)
INSERT IGNORE INTO `interview_rounds` (`id`, `drive_id`, `round_name`, `round_order`, `interview_type`, `description`, `is_active`, `created_at`, `updated_at`) VALUES (1, 1, 'Round 1: Technical Interview', 1, 'TECHNICAL', 'Core programming, SQL, and problem-solving evaluation.', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- question_options (24 rows)
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (1, 1, 'A', '250 meters', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (2, 1, 'B', '300 meters', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (3, 1, 'C', '350 meters', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (4, 1, 'D', '200 meters', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (5, 2, 'A', '162', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (6, 2, 'B', '216', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (7, 2, 'C', '243', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (8, 2, 'D', '324', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (9, 3, 'A', 'Transient', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (10, 3, 'B', 'Permanent', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (11, 3, 'C', 'Fragile', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (12, 3, 'D', 'Brief', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (13, 4, 'A', 'O(1)', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (14, 4, 'B', 'O(log n)', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (15, 4, 'C', 'O(n)', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (16, 4, 'D', 'O(n log n)', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (17, 5, 'A', 'READ COMMITTED', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (18, 5, 'B', 'REPEATABLE READ', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (19, 5, 'C', 'SERIALIZABLE', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (20, 5, 'D', 'READ UNCOMMITTED', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (21, 6, 'A', 'Round Robin', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (22, 6, 'B', 'FIFO', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (23, 6, 'C', 'Shortest Job First', 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `created_at`, `updated_at`) VALUES (24, 6, 'D', 'Multilevel Feedback Queue', 0, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- student_drive_registrations (2 rows)
INSERT IGNORE INTO `student_drive_registrations` (`id`, `drive_id`, `student_id`, `registration_status`, `registered_at`, `created_at`, `updated_at`) VALUES (1, 1, 1, 'REGISTERED', '2026-12-23 17:32:23', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `student_drive_registrations` (`id`, `drive_id`, `student_id`, `registration_status`, `registered_at`, `created_at`, `updated_at`) VALUES (2, 1, 2, 'REGISTERED', '2026-12-23 17:32:23', '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- exam_examiners (1 rows)
INSERT IGNORE INTO `exam_examiners` (`id`, `exam_id`, `user_id`, `assigned_by`, `created_at`, `updated_at`) VALUES (1, 1, 6, NULL, '2026-12-23 17:32:24', '2026-12-23 17:32:24');

-- examination_question_rules (6 rows)
INSERT IGNORE INTO `examination_question_rules` (`id`, `exam_id`, `category_id`, `difficulty`, `question_count`, `created_at`, `updated_at`) VALUES (1, 1, 1, NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_question_rules` (`id`, `exam_id`, `category_id`, `difficulty`, `question_count`, `created_at`, `updated_at`) VALUES (2, 1, 2, NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_question_rules` (`id`, `exam_id`, `category_id`, `difficulty`, `question_count`, `created_at`, `updated_at`) VALUES (3, 1, 3, NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_question_rules` (`id`, `exam_id`, `category_id`, `difficulty`, `question_count`, `created_at`, `updated_at`) VALUES (4, 1, 7, NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_question_rules` (`id`, `exam_id`, `category_id`, `difficulty`, `question_count`, `created_at`, `updated_at`) VALUES (5, 1, 9, NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `examination_question_rules` (`id`, `exam_id`, `category_id`, `difficulty`, `question_count`, `created_at`, `updated_at`) VALUES (6, 1, 10, NULL, 1, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- examination_security_settings (1 rows)
INSERT IGNORE INTO `examination_security_settings` (`id`, `exam_id`, `require_fullscreen`, `max_tab_switch_violations`, `enable_tab_switch_warning`, `auto_submit_on_violation`, `restrict_copy_paste`, `restrict_right_click`, `enable_webcam_monitoring`, `enable_screen_monitoring`, `allow_mobile_exam`, `require_secure_browser`, `single_session_only`, `warning_threshold`, `enable_proctoring`, `violation_action`, `require_microphone`, `enable_multiple_face_detection`, `session_idle_timeout_seconds`, `created_at`, `updated_at`) VALUES (1, 1, 1, 3, 1, 1, 1, 1, 0, 0, 0, 0, 1, 2, 1, 'UNDER_REVIEW', 0, 1, 300, '2026-12-23 17:32:23', '2026-12-23 17:32:23');

-- student_examination_assignments (2 rows)
INSERT IGNORE INTO `student_examination_assignments` (`id`, `exam_id`, `student_id`, `assigned_by`, `status`, `assigned_at`, `created_at`, `updated_at`) VALUES (1, 1, 1, 2, 'ASSIGNED', '2026-12-23 17:32:23', '2026-12-23 17:32:23', '2026-12-23 17:32:23');
INSERT IGNORE INTO `student_examination_assignments` (`id`, `exam_id`, `student_id`, `assigned_by`, `status`, `assigned_at`, `created_at`, `updated_at`) VALUES (2, 1, 2, 2, 'ASSIGNED', '2026-12-23 17:32:23', '2026-12-23 17:32:23', '2026-12-23 17:32:23');

SET FOREIGN_KEY_CHECKS = 1;
