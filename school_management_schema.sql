CREATE DATABASE IF NOT EXISTS school_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE school_management;

CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO roles (name) VALUES
  ('admin'),
  ('teacher'),
  ('student');

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_id (role_id),
  CONSTRAINT fk_users_role
    FOREIGN KEY (role_id) REFERENCES roles (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subject_enrolments (
  id CHAR(36) NOT NULL,
  student_user_id INT UNSIGNED NOT NULL,
  academic_year VARCHAR(9) NOT NULL,
  curriculum VARCHAR(60) NOT NULL,
  class_level VARCHAR(20) NOT NULL,
  subjects JSON NOT NULL,
  fee DECIMAL(12, 2) NOT NULL,
  amount_paid DECIMAL(12, 2) NULL,
  status ENUM('pending_payment', 'enrolled') NOT NULL DEFAULT 'pending_payment',
  exam_registered_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subject_enrolments_student_year (student_user_id, academic_year),
  KEY idx_subject_enrolments_student_created (student_user_id, created_at),
  CONSTRAINT fk_subject_enrolments_user
    FOREIGN KEY (student_user_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Existing installations: run the academic-year migration below once before adding the unique key.
-- UPDATE existing records to the year in which they were registered if the default mapping is not correct.
-- ALTER TABLE subject_enrolments ADD COLUMN academic_year VARCHAR(9) NULL AFTER student_user_id;
-- UPDATE subject_enrolments
--   SET academic_year = CONCAT(YEAR(created_at), '/', YEAR(created_at) + 1)
--   WHERE academic_year IS NULL;
-- ALTER TABLE subject_enrolments MODIFY academic_year VARCHAR(9) NOT NULL;
-- ALTER TABLE subject_enrolments ADD COLUMN exam_registered_at DATETIME NULL AFTER status;
-- ALTER TABLE subject_enrolments
--   ADD UNIQUE KEY uq_subject_enrolments_student_year (student_user_id, academic_year);

CREATE TABLE IF NOT EXISTS subject_enrolment_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject_enrolment_id CHAR(36) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  method VARCHAR(40) NOT NULL,
  status ENUM('confirmed') NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_subject_enrolment_payments (subject_enrolment_id),
  CONSTRAINT fk_subject_enrolment_payments
    FOREIGN KEY (subject_enrolment_id) REFERENCES subject_enrolments (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_profile_photos (
  student_user_id INT UNSIGNED NOT NULL,
  photo_url VARCHAR(2048) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (student_user_id),
  CONSTRAINT fk_student_profile_photos_user
    FOREIGN KEY (student_user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_role_credentials (
  user_id INT UNSIGNED NOT NULL,
  role ENUM('admin', 'teacher', 'student') NOT NULL,
  student_admission_no VARCHAR(30) NULL,
  student_date_of_birth DATE NULL,
  teacher_staff_no VARCHAR(30) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_user_role_student_admission_no (student_admission_no),
  UNIQUE KEY uq_user_role_teacher_staff_no (teacher_staff_no),
  CONSTRAINT fk_user_role_credentials_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sign_in_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  signed_in_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user_sign_in_history_user_time (user_id, signed_in_at),
  CONSTRAINT fk_user_sign_in_history_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
