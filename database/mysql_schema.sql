-- ============================================================================
-- Diaspark Hiring - MySQL 8.x Schema (generated from SQLAlchemy models)
-- 38 tables, INT AUTO_INCREMENT keys, InnoDB / utf8mb4
-- Run this in MySQL Workbench or: mysql -u root -p < database/mysql_schema.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `DisparkHiring` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `DisparkHiring`;

SET FOREIGN_KEY_CHECKS = 0;

-- Table: colleges
CREATE TABLE IF NOT EXISTS colleges (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	name VARCHAR(255) NOT NULL, 
	code VARCHAR(50) NOT NULL, 
	city VARCHAR(100) NOT NULL, 
	state VARCHAR(100) NOT NULL, 
	address VARCHAR(500), 
	tpo_name VARCHAR(150), 
	tpo_email VARCHAR(255), 
	tpo_phone VARCHAR(20), 
	is_active BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: examination_categories
CREATE TABLE IF NOT EXISTS examination_categories (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	name VARCHAR(120) NOT NULL, 
	slug VARCHAR(120) NOT NULL, 
	description VARCHAR(500), 
	is_active BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name), 
	UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: permissions
CREATE TABLE IF NOT EXISTS permissions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	permission_name VARCHAR(100) NOT NULL, 
	description VARCHAR(255), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (permission_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: roles
CREATE TABLE IF NOT EXISTS roles (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	name VARCHAR(50) NOT NULL, 
	display_name VARCHAR(100) NOT NULL, 
	description VARCHAR(255), 
	permissions_json TEXT, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: role_permissions
CREATE TABLE IF NOT EXISTS role_permissions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	role_id INTEGER NOT NULL, 
	permission_id INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_role_permissions_pair` UNIQUE (role_id, permission_id), 
	FOREIGN KEY(role_id) REFERENCES roles (id) ON DELETE CASCADE, 
	FOREIGN KEY(permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: users
CREATE TABLE IF NOT EXISTS users (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	role_id INTEGER NOT NULL, 
	full_name VARCHAR(150) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	mobile VARCHAR(20), 
	password_hash VARCHAR(512) NOT NULL, 
	employee_code VARCHAR(50), 
	department VARCHAR(100), 
	account_status VARCHAR(20) NOT NULL, 
	created_by INTEGER, 
	is_active BOOL NOT NULL, 
	last_login_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(role_id) REFERENCES roles (id), 
	UNIQUE (email), 
	FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER, 
	action VARCHAR(100) NOT NULL, 
	entity_type VARCHAR(100) NOT NULL, 
	entity_id VARCHAR(100), 
	old_values_json TEXT, 
	new_values_json TEXT, 
	ip_address VARCHAR(64), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: campus_drives
CREATE TABLE IF NOT EXISTS campus_drives (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	drive_code VARCHAR(50) NOT NULL, 
	title VARCHAR(255) NOT NULL, 
	description TEXT, 
	drive_date DATE NOT NULL, 
	location VARCHAR(255) NOT NULL, 
	eligible_branches_json TEXT NOT NULL, 
	eligible_years_json TEXT NOT NULL, 
	registration_limit INTEGER, 
	rounds_config_json TEXT, 
	is_active BOOL NOT NULL, 
	created_by INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (drive_code), 
	FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: interviewers
CREATE TABLE IF NOT EXISTS interviewers (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	designation VARCHAR(120) NOT NULL, 
	expertise_areas VARCHAR(500), 
	is_available BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: questions
CREATE TABLE IF NOT EXISTS questions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	category_id INTEGER NOT NULL, 
	question_text TEXT NOT NULL, 
	difficulty VARCHAR(20) NOT NULL, 
	marks NUMERIC(6, 2) NOT NULL, 
	negative_marks NUMERIC(6, 2) NOT NULL, 
	explanation TEXT, 
	is_active BOOL NOT NULL, 
	created_by INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(category_id) REFERENCES examination_categories (id), 
	FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: students
CREATE TABLE IF NOT EXISTS students (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	college_id INTEGER NOT NULL, 
	student_code VARCHAR(60) NOT NULL, 
	registration_number VARCHAR(100) NOT NULL, 
	full_name VARCHAR(150) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	mobile_number VARCHAR(20) NOT NULL, 
	branch VARCHAR(100) NOT NULL, 
	academic_year VARCHAR(30) NOT NULL, 
	graduation_year INTEGER NOT NULL, 
	cgpa NUMERIC(4, 2), 
	semester VARCHAR(20), 
	marks_10th NUMERIC(5, 2), 
	marks_12th NUMERIC(5, 2), 
	resume_url VARCHAR(500), 
	is_active BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_students_college_reg` UNIQUE (college_id, registration_number), 
	UNIQUE (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id), 
	FOREIGN KEY(college_id) REFERENCES colleges (id), 
	UNIQUE (student_code), 
	UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: user_sessions
CREATE TABLE IF NOT EXISTS user_sessions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	session_jti VARCHAR(128) NOT NULL, 
	refresh_token_hash VARCHAR(512) NOT NULL, 
	ip_address VARCHAR(64), 
	user_agent VARCHAR(512), 
	device_fingerprint VARCHAR(255), 
	is_active BOOL NOT NULL, 
	expires_at DATETIME NOT NULL, 
	revoked_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	UNIQUE (session_jti)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: drive_colleges
CREATE TABLE IF NOT EXISTS drive_colleges (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	drive_id INTEGER NOT NULL, 
	college_id INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_drive_colleges_pair` UNIQUE (drive_id, college_id), 
	FOREIGN KEY(drive_id) REFERENCES campus_drives (id) ON DELETE CASCADE, 
	FOREIGN KEY(college_id) REFERENCES colleges (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: examinations
CREATE TABLE IF NOT EXISTS examinations (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	drive_id INTEGER NOT NULL, 
	title VARCHAR(255) NOT NULL, 
	exam_code VARCHAR(60) NOT NULL, 
	description TEXT, 
	instructions TEXT, 
	duration_minutes INTEGER NOT NULL, 
	total_questions INTEGER NOT NULL, 
	total_marks NUMERIC(8, 2) NOT NULL, 
	passing_marks NUMERIC(8, 2) NOT NULL, 
	start_window DATETIME NOT NULL, 
	end_window DATETIME NOT NULL, 
	paper_file_name VARCHAR(255), 
	paper_file_path VARCHAR(255), 
	status VARCHAR(30) NOT NULL, 
	is_published BOOL NOT NULL, 
	created_by INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(drive_id) REFERENCES campus_drives (id), 
	UNIQUE (exam_code), 
	FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: interview_rounds
CREATE TABLE IF NOT EXISTS interview_rounds (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	drive_id INTEGER NOT NULL, 
	round_name VARCHAR(150) NOT NULL, 
	round_order INTEGER NOT NULL, 
	interview_type VARCHAR(30) NOT NULL, 
	description TEXT, 
	is_active BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_ir_drive_order` UNIQUE (drive_id, round_order), 
	FOREIGN KEY(drive_id) REFERENCES campus_drives (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: question_options
CREATE TABLE IF NOT EXISTS question_options (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	question_id INTEGER NOT NULL, 
	option_label VARCHAR(1) NOT NULL, 
	option_text TEXT NOT NULL, 
	is_correct BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_question_options_label` UNIQUE (question_id, option_label), 
	FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: student_drive_registrations
CREATE TABLE IF NOT EXISTS student_drive_registrations (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	drive_id INTEGER NOT NULL, 
	student_id INTEGER NOT NULL, 
	registration_status VARCHAR(30) NOT NULL, 
	registered_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_sdr_drive_student` UNIQUE (drive_id, student_id), 
	FOREIGN KEY(drive_id) REFERENCES campus_drives (id), 
	FOREIGN KEY(student_id) REFERENCES students (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: student_profile_change_requests
CREATE TABLE IF NOT EXISTS student_profile_change_requests (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	student_id INTEGER NOT NULL, 
	proposed_values_json TEXT NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	reviewed_by INTEGER, 
	reviewed_at DATETIME, 
	review_note VARCHAR(500), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `CK_student_profile_change_requests_status` CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')), 
	FOREIGN KEY(student_id) REFERENCES students (id) ON DELETE CASCADE, 
	FOREIGN KEY(reviewed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX `IX_student_profile_change_requests_status` ON student_profile_change_requests (status, created_at);
-- Note: non-unique in MySQL (MSSQL/SQLite use a filtered unique index):
CREATE INDEX `UX_student_profile_change_requests_pending` ON student_profile_change_requests (student_id);

-- Table: exam_examiners
CREATE TABLE IF NOT EXISTS exam_examiners (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exam_id INTEGER NOT NULL, 
	user_id INTEGER NOT NULL, 
	assigned_by INTEGER, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_exam_examiners_pair` UNIQUE (exam_id, user_id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id) ON DELETE CASCADE, 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(assigned_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: exam_paper_answer_keys
CREATE TABLE IF NOT EXISTS exam_paper_answer_keys (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exam_id INTEGER NOT NULL, 
	question_number INTEGER NOT NULL, 
	question_text TEXT, 
	option_a TEXT, 
	option_b TEXT, 
	option_c TEXT, 
	option_d TEXT, 
	correct_option VARCHAR(1) NOT NULL, 
	marks NUMERIC(8, 2) NOT NULL, 
	negative_marks NUMERIC(8, 2) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_exam_paper_answer_key_question` UNIQUE (exam_id, question_number), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: examination_paper_versions
CREATE TABLE IF NOT EXISTS examination_paper_versions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exam_id INTEGER NOT NULL, 
	file_name VARCHAR(255) NOT NULL, 
	stored_file_name VARCHAR(255) NOT NULL, 
	is_current BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: examination_question_rules
CREATE TABLE IF NOT EXISTS examination_question_rules (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exam_id INTEGER NOT NULL, 
	category_id INTEGER NOT NULL, 
	difficulty VARCHAR(20), 
	question_count INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id) ON DELETE CASCADE, 
	FOREIGN KEY(category_id) REFERENCES examination_categories (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: examination_security_settings
CREATE TABLE IF NOT EXISTS examination_security_settings (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exam_id INTEGER NOT NULL, 
	require_fullscreen BOOL NOT NULL, 
	max_tab_switch_violations INTEGER NOT NULL, 
	enable_tab_switch_warning BOOL NOT NULL, 
	auto_submit_on_violation BOOL NOT NULL, 
	restrict_copy_paste BOOL NOT NULL, 
	restrict_right_click BOOL NOT NULL, 
	enable_webcam_monitoring BOOL NOT NULL, 
	enable_screen_monitoring BOOL NOT NULL, 
	allow_mobile_exam BOOL NOT NULL, 
	require_secure_browser BOOL NOT NULL, 
	single_session_only BOOL NOT NULL, 
	warning_threshold INTEGER NOT NULL, 
	enable_proctoring BOOL NOT NULL, 
	violation_action VARCHAR(20) NOT NULL, 
	require_microphone BOOL NOT NULL, 
	enable_multiple_face_detection BOOL NOT NULL, 
	session_idle_timeout_seconds INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (exam_id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: interview_schedules
CREATE TABLE IF NOT EXISTS interview_schedules (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	round_id INTEGER NOT NULL, 
	student_id INTEGER NOT NULL, 
	scheduled_start DATETIME NOT NULL, 
	scheduled_end DATETIME NOT NULL, 
	mode VARCHAR(30) NOT NULL, 
	meeting_link_or_room VARCHAR(500), 
	student_instructions TEXT, 
	is_published_to_student BOOL NOT NULL, 
	status VARCHAR(30) NOT NULL, 
	created_by INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_is_round_student` UNIQUE (round_id, student_id), 
	FOREIGN KEY(round_id) REFERENCES interview_rounds (id), 
	FOREIGN KEY(student_id) REFERENCES students (id), 
	FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: report_exports
CREATE TABLE IF NOT EXISTS report_exports (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exported_by INTEGER NOT NULL, 
	drive_id INTEGER, 
	exam_id INTEGER, 
	report_type VARCHAR(60) NOT NULL, 
	filters_json TEXT, 
	file_name VARCHAR(255) NOT NULL, 
	row_count INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(exported_by) REFERENCES users (id), 
	FOREIGN KEY(drive_id) REFERENCES campus_drives (id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: student_examination_assignments
CREATE TABLE IF NOT EXISTS student_examination_assignments (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	exam_id INTEGER NOT NULL, 
	student_id INTEGER NOT NULL, 
	assigned_by INTEGER NOT NULL, 
	status VARCHAR(30) NOT NULL, 
	assigned_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_sea_exam_student` UNIQUE (exam_id, student_id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id), 
	FOREIGN KEY(student_id) REFERENCES students (id), 
	FOREIGN KEY(assigned_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: interview_evaluations
CREATE TABLE IF NOT EXISTS interview_evaluations (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	schedule_id INTEGER NOT NULL, 
	interviewer_id INTEGER NOT NULL, 
	technical_score NUMERIC(5, 2) NOT NULL, 
	communication_score NUMERIC(5, 2) NOT NULL, 
	problem_solving_score NUMERIC(5, 2) NOT NULL, 
	overall_score NUMERIC(5, 2) NOT NULL, 
	decision VARCHAR(30) NOT NULL, 
	internal_remarks TEXT, 
	submitted_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_ie_schedule_interviewer` UNIQUE (schedule_id, interviewer_id), 
	FOREIGN KEY(schedule_id) REFERENCES interview_schedules (id), 
	FOREIGN KEY(interviewer_id) REFERENCES interviewers (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: student_examination_attempts
CREATE TABLE IF NOT EXISTS student_examination_attempts (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	assignment_id INTEGER NOT NULL, 
	exam_id INTEGER NOT NULL, 
	student_id INTEGER NOT NULL, 
	attempt_number INTEGER NOT NULL, 
	status VARCHAR(30) NOT NULL, 
	started_at DATETIME NOT NULL, 
	must_submit_at DATETIME NOT NULL, 
	submitted_at DATETIME, 
	submission_type VARCHAR(30), 
	violation_count INTEGER NOT NULL, 
	is_locked BOOL NOT NULL, 
	client_ip VARCHAR(64), 
	user_agent VARCHAR(512), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_attempts_assignment_num` UNIQUE (assignment_id, attempt_number), 
	FOREIGN KEY(assignment_id) REFERENCES student_examination_assignments (id), 
	FOREIGN KEY(exam_id) REFERENCES examinations (id), 
	FOREIGN KEY(student_id) REFERENCES students (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: attempt_questions
CREATE TABLE IF NOT EXISTS attempt_questions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	question_id INTEGER NOT NULL, 
	question_order INTEGER NOT NULL, 
	option_order_json VARCHAR(500) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_attempt_q_unique` UNIQUE (attempt_id, question_id), 
	CONSTRAINT `UQ_attempt_q_order` UNIQUE (attempt_id, question_order), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id) ON DELETE CASCADE, 
	FOREIGN KEY(question_id) REFERENCES questions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: candidate_exam_restrictions
CREATE TABLE IF NOT EXISTS candidate_exam_restrictions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	student_id INTEGER NOT NULL, 
	exam_id INTEGER NOT NULL, 
	attempt_id INTEGER NOT NULL, 
	restriction_reason VARCHAR(500) NOT NULL, 
	restriction_status VARCHAR(30) NOT NULL, 
	is_active BOOL NOT NULL, 
	restricted_at DATETIME NOT NULL, 
	reviewed_by INTEGER, 
	reviewed_at DATETIME, 
	review_note VARCHAR(500), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `CK_candidate_exam_restrictions_status` CHECK (restriction_status IN ('PENDING_REVIEW', 'DISQUALIFIED', 'RELEASED')), 
	FOREIGN KEY(student_id) REFERENCES students (id) ON DELETE CASCADE, 
	FOREIGN KEY(exam_id) REFERENCES examinations (id) ON DELETE CASCADE, 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id) ON DELETE CASCADE, 
	FOREIGN KEY(reviewed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX `IX_candidate_exam_restrictions_status` ON candidate_exam_restrictions (is_active, restriction_status, restricted_at);
-- Note: non-unique in MySQL (MSSQL/SQLite use a filtered unique index):
CREATE INDEX `UX_candidate_exam_restrictions_active` ON candidate_exam_restrictions (student_id, exam_id);

-- Table: exam_attempt_sessions
CREATE TABLE IF NOT EXISTS exam_attempt_sessions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	student_id INTEGER NOT NULL, 
	token_hash VARCHAR(64) NOT NULL, 
	last_heartbeat_at DATETIME NOT NULL, 
	is_active BOOL NOT NULL, 
	revoked_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (attempt_id), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id) ON DELETE CASCADE, 
	FOREIGN KEY(student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Note: non-unique in MySQL (MSSQL/SQLite use a filtered unique index):
CREATE INDEX `UX_exam_attempt_sessions_active_student` ON exam_attempt_sessions (student_id);

-- Table: examination_activity_logs
CREATE TABLE IF NOT EXISTS examination_activity_logs (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	client_event_id CHAR(32), 
	event_type VARCHAR(60) NOT NULL, 
	severity VARCHAR(20) NOT NULL, 
	details_json TEXT, 
	admin_review_status VARCHAR(20) NOT NULL, 
	occurred_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE UNIQUE INDEX `UX_exam_activity_logs_client_event` ON examination_activity_logs (attempt_id, client_event_id);

-- Table: examination_results
CREATE TABLE IF NOT EXISTS examination_results (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	total_questions INTEGER NOT NULL, 
	attempted_questions INTEGER NOT NULL, 
	correct_answers INTEGER NOT NULL, 
	incorrect_answers INTEGER NOT NULL, 
	unanswered_questions INTEGER NOT NULL, 
	total_marks NUMERIC(8, 2) NOT NULL, 
	obtained_marks NUMERIC(8, 2) NOT NULL, 
	negative_marks NUMERIC(8, 2) NOT NULL, 
	percentage NUMERIC(6, 2) NOT NULL, 
	passing_marks NUMERIC(8, 2) NOT NULL, 
	pass_fail_status VARCHAR(20) NOT NULL, 
	time_taken_seconds INTEGER NOT NULL, 
	proctoring_review_status VARCHAR(30) NOT NULL, 
	hr_remarks TEXT, 
	is_manually_overridden BOOL NOT NULL, 
	override_reason VARCHAR(500), 
	overridden_by INTEGER, 
	overridden_at DATETIME, 
	evaluated_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (attempt_id), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id), 
	FOREIGN KEY(overridden_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: interview_feedback
CREATE TABLE IF NOT EXISTS interview_feedback (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	evaluation_id INTEGER NOT NULL, 
	topic_or_question VARCHAR(500) NOT NULL, 
	score NUMERIC(5, 2), 
	remarks TEXT, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(evaluation_id) REFERENCES interview_evaluations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: proctoring_sessions
CREATE TABLE IF NOT EXISTS proctoring_sessions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	consent_given BOOL NOT NULL, 
	webcam_verified BOOL NOT NULL, 
	baseline_photo_url VARCHAR(500), 
	risk_score INTEGER NOT NULL, 
	status VARCHAR(30) NOT NULL, 
	started_at DATETIME NOT NULL, 
	ended_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (attempt_id), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: student_paper_answers
CREATE TABLE IF NOT EXISTS student_paper_answers (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	question_number INTEGER NOT NULL, 
	selected_option VARCHAR(1), 
	is_marked_for_review BOOL NOT NULL, 
	answered_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_student_paper_answer_question` UNIQUE (attempt_id, question_number), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: proctoring_events
CREATE TABLE IF NOT EXISTS proctoring_events (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	proctoring_session_id INTEGER NOT NULL, 
	event_type VARCHAR(60) NOT NULL, 
	face_count INTEGER, 
	confidence_score NUMERIC(5, 2), 
	snapshot_url VARCHAR(500), 
	metadata_json TEXT, 
	captured_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(proctoring_session_id) REFERENCES proctoring_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: student_answers
CREATE TABLE IF NOT EXISTS student_answers (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	attempt_id INTEGER NOT NULL, 
	attempt_question_id INTEGER NOT NULL, 
	selected_option_id INTEGER, 
	is_marked_for_review BOOL NOT NULL, 
	answered_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT `UQ_student_answers_aq` UNIQUE (attempt_id, attempt_question_id), 
	FOREIGN KEY(attempt_id) REFERENCES student_examination_attempts (id), 
	FOREIGN KEY(attempt_question_id) REFERENCES attempt_questions (id), 
	FOREIGN KEY(selected_option_id) REFERENCES question_options (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
