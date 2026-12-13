DROP TABLE IF EXISTS user_tokens;
DROP TABLE IF EXISTS promotion_tests;
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS belt_ranks;

CREATE TABLE belt_ranks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  color VARCHAR(20) NULL DEFAULT NULL,
  sequence INT NOT NULL UNIQUE,
  min_classes INT NOT NULL DEFAULT 0,
  min_months INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  birth_date DATE NULL,
  current_belt_id INT NOT NULL,
  belt_start_date DATE NOT NULL,
  parent_name VARCHAR(100) NULL,
  parent_contact VARCHAR(100) NULL,
  FOREIGN KEY (current_belt_id) REFERENCES belt_ranks(id)
) ENGINE=InnoDB;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('head_instructor','student') NOT NULL,
  student_id INT NULL,
  FOREIGN KEY (student_id) REFERENCES students(id),
  CHECK (
    (role = 'student' AND student_id IS NOT NULL) OR
    (role = 'head_instructor' AND student_id IS NULL)
  )
) ENGINE=InnoDB;

CREATE TABLE user_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token VARCHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);


CREATE TABLE attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  class_date DATE NOT NULL,
  status ENUM('present','absent','excused') NOT NULL,
  recorded_at DATETIME DEFAULT NULL,
  UNIQUE KEY uq_student_date (student_id, class_date),
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;

CREATE TABLE promotion_tests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  belt_rank_id INT NOT NULL,
  test_date DATE NOT NULL,
  result ENUM('pass','fail','pending') NOT NULL DEFAULT 'pending',
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (belt_rank_id) REFERENCES belt_ranks(id)
) ENGINE=InnoDB;

-- Sample Data (Password for all accounts: password123)
INSERT INTO belt_ranks (id, name, sequence, min_classes, min_months) VALUES
  (1, 'White',  1, 10, 2),
  (2, 'Yellow', 2, 20, 3),
  (3, 'Green',  3, 30, 4);

INSERT INTO students (id, full_name, birth_date, current_belt_id, belt_start_date, parent_contact) VALUES
  (1, 'Juan Dela Cruz', '2015-03-12', 1, '2026-01-05', 'Ana Dela Cruz - 0917-000-0001'),
  (2, 'Maria Santos',   '2016-07-20', 1, '2026-10-01', 'Pedro Santos - 0917-000-0002');

INSERT INTO users (username, password_hash, role, student_id) VALUES
  ('juan_student', '$2y$10$N5q86/E3YTvZwaIlf.E0Mu1xSRfjZPCcRUVeDzHksrDLHXXRdPYO.', 'student', 1),
  ('maria_student', '$2y$10$N5q86/E3YTvZwaIlf.E0Mu1xSRfjZPCcRUVeDzHksrDLHXXRdPYO.', 'student', 2),
  ('head_instructor', '$2y$10$N5q86/E3YTvZwaIlf.E0Mu1xSRfjZPCcRUVeDzHksrDLHXXRdPYO.', 'head_instructor', NULL);

INSERT INTO attendance (student_id, class_date, status, recorded_at) VALUES
  (1, '2026-01-07', 'present', NULL), (1, '2026-01-14', 'present', NULL),
  (1, '2026-01-21', 'present', NULL), (1, '2026-01-28', 'present', NULL),
  (1, '2026-02-04', 'present', NULL), (1, '2026-02-11', 'present', NULL),
  (1, '2026-02-18', 'present', NULL), (1, '2026-02-25', 'present', NULL),
  (1, '2026-03-04', 'present', NULL), (1, '2026-03-11', 'present', NULL),
  (1, '2026-03-18', 'present', NULL), (1, '2026-03-25', 'excused', NULL),
  (2, '2026-10-05', 'present', NULL), (2, '2026-10-12', 'present', NULL),
  (2, '2026-10-19', 'present', NULL);

INSERT INTO promotion_tests (student_id, belt_rank_id, test_date, result) VALUES
  (1, 2, '2026-11-28', 'pending');
