DROP DATABASE IF EXISTS clinic_db;
CREATE DATABASE clinic_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE clinic_db;

-- 1. USERS TABLE
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('patient', 'doctor') NOT NULL DEFAULT 'patient',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. DOCTORS TABLE (Removed specialty column)
CREATE TABLE doctors (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  CONSTRAINT fk_doctor_user FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. APPOINTMENTS TABLE
CREATE TABLE appointments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  doctor_id INT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('Scheduled','Completed','Cancelled') NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_appt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_appt_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  UNIQUE KEY uq_doctor_slot (doctor_id, appointment_date, appointment_time)
) ENGINE=InnoDB;

-- 4. INSERT INITIAL DOCTORS (Just names starting with Dr.)
INSERT INTO users (full_name, email, password_hash, role) VALUES 
('Dr. Maria Santos', 'maria@clinic.com', 'dummyhash', 'doctor'),
('Dr. Jose Reyes', 'jose@clinic.com', 'dummyhash', 'doctor'),
('Dr. Ana Cruz', 'ana@clinic.com', 'dummyhash', 'doctor'),
('Dr. Paolo Garcia', 'paolo@clinic.com', 'dummyhash', 'doctor');

INSERT INTO doctors (id, full_name) VALUES
(1, 'Dr. Maria Santos'),
(2, 'Dr. Jose Reyes'),
(3, 'Dr. Ana Cruz'),
(4, 'Dr. Paolo Garcia');