-- Users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) CHECK (role IN ('admin','receptionist','doctor')) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Doctors table
CREATE TABLE IF NOT EXISTS doctors (
    id SERIAL PRIMARY KEY,
    doctor_id VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50),
    specialization VARCHAR(100),
    experience INTEGER,
    email VARCHAR(100),
    phone VARCHAR(20),
    status VARCHAR(20) CHECK (status IN ('on-duty','leave')) DEFAULT 'on-duty',
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Patients table
CREATE TABLE IF NOT EXISTS patients (
    id SERIAL PRIMARY KEY,
    patient_id VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50),
    age INTEGER,
    gender VARCHAR(10),
    blood_group VARCHAR(5),
    department VARCHAR(50),
    phone VARCHAR(20),
    address TEXT,
    status VARCHAR(20) CHECK (status IN ('stable','critical','observation','discharged')) DEFAULT 'stable',
    doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
    admitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_modified_by VARCHAR(100)
);

-- Appointments table
CREATE TABLE IF NOT EXISTS appointments (
    id SERIAL PRIMARY KEY,
    appt_id VARCHAR(20) UNIQUE NOT NULL,
    patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    appt_date DATE NOT NULL,
    appt_time TIME NOT NULL,
    visit_type VARCHAR(50) DEFAULT 'OPD',
    status VARCHAR(20) CHECK (status IN ('scheduled','waiting','done','emergency')) DEFAULT 'scheduled',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bills table
CREATE TABLE IF NOT EXISTS bills (
    id SERIAL PRIMARY KEY,
    bill_id VARCHAR(20) UNIQUE NOT NULL,
    patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    consult_fee DECIMAL(10,2) DEFAULT 0,
    medicine_cost DECIMAL(10,2) DEFAULT 0,
    lab_fee DECIMAL(10,2) DEFAULT 0,
    room_charges DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) CHECK (status IN ('pending','paid','overdue')) DEFAULT 'pending',
    bill_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Prescriptions table
CREATE TABLE IF NOT EXISTS prescriptions (
    id SERIAL PRIMARY KEY,
    rx_id VARCHAR(20) UNIQUE NOT NULL,
    patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    diagnosis TEXT,
    medicines TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Staff table
CREATE TABLE IF NOT EXISTS staff (
    id SERIAL PRIMARY KEY,
    staff_id VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(50),
    department VARCHAR(50),
    phone VARCHAR(20),
    shift VARCHAR(20) CHECK (shift IN ('Day','Night','Rotating')) DEFAULT 'Day',
    status VARCHAR(20) CHECK (status IN ('active','inactive')) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Medicines table
CREATE TABLE IF NOT EXISTS medicines (
    id SERIAL PRIMARY KEY,
    med_id VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50),
    price DECIMAL(10,2),
    stock INTEGER,
    unit VARCHAR(20) DEFAULT 'tabs',
    expiry DATE,
    status VARCHAR(20) CHECK (status IN ('in-stock','low-stock','out-of-stock')) DEFAULT 'in-stock'
);

-- Beds table
CREATE TABLE IF NOT EXISTS beds (
    id SERIAL PRIMARY KEY,
    bed_id VARCHAR(20) UNIQUE NOT NULL,
    bed_number VARCHAR(10),
    ward VARCHAR(50),
    status VARCHAR(20) CHECK (status IN ('available','occupied','maintenance')) DEFAULT 'available',
    patient_id INTEGER REFERENCES patients(id) ON DELETE SET NULL
);

-- Password resets table
CREATE TABLE IF NOT EXISTS password_resets (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL,
    otp VARCHAR(6) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert sample admin user
INSERT INTO users (username, password, role, full_name, email) VALUES
('admin', 'admin123', 'admin', 'Admin Kumar', 'admin@medicare.com')
ON CONFLICT (username) DO NOTHING;

select * from users;

show tables;


UPDATE users 
SET email = 'rakeshkumar1805red@gmail.com' 
WHERE username = 'admin';
SELECT username, email FROM users WHERE username = 'admin';


select * from password_resets;
select * from patients;
select * from 

SELECT COUNT(*) FROM patients;
SELECT COUNT(*) FROM appointments WHERE appt_date = CURRENT_DATE;
SELECT COUNT(*) FROM bills;

select * from users;
