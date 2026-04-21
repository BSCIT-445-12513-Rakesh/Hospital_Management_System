require('dotenv').config();
console.log('EMAIL_USER:', process.env.EMAIL_USER);
console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '✅ Loaded' : '❌ Missing');

const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// PostgreSQL connection
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'medicare_hms',
    password: '123456',   // <-- apna PostgreSQL password daalo
    port: 5432,
});

pool.connect((err) => {
    if (err) console.error('❌ DB error:', err.message);
    else console.log('✅ Connected to PostgreSQL');
});

const query = (text, params) => pool.query(text, params);

// ==================== AUTH ====================
app.post('/api/auth.php', async (req, res) => {
    const action = req.query.action;
    if (action === 'login') {
        const { username, password } = req.body;
        try {
            const result = await query(`SELECT id, username, password, role, full_name FROM users WHERE username = $1`, [username]);
            if (result.rows.length === 0 || result.rows[0].password !== password) {
                return res.status(401).json({ success: false, message: 'Invalid credentials' });
            }
            const user = result.rows[0];
            let response = { success: true, role: user.role, full_name: user.full_name, username: user.username };
            if (user.role === 'doctor') {
                const docRes = await query(`SELECT id, doctor_id, specialization FROM doctors WHERE user_id = $1`, [user.id]);
                if (docRes.rows.length) {
                    response.doctor_db_id = docRes.rows[0].id;
                    response.doctor_id = docRes.rows[0].doctor_id;
                    response.specialization = docRes.rows[0].specialization;
                }
            }
            res.json(response);
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, message: 'Server error' });
        }
    } else if (action === 'logout') {
        res.json({ success: true });
    } else {
        res.status(400).json({ error: 'Invalid action' });
    }
});

// ==================== PATIENTS ====================
app.get('/api/patients.php', async (req, res) => {
    const id = req.query.id;
    if (id) {
        try {
            const result = await query(`SELECT p.*, COALESCE('Dr. ' || d.first_name || ' ' || d.last_name, '') AS doctor_name
                                        FROM patients p LEFT JOIN doctors d ON p.doctor_id = d.id WHERE p.id = $1`, [id]);
            if (result.rows.length) res.json(result.rows[0]);
            else res.status(404).json({ error: 'Patient not found' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else {
        const search = req.query.search || '';
        const status = req.query.status || '';
        let sql = `SELECT p.*, COALESCE('Dr. ' || d.first_name || ' ' || d.last_name, '') AS doctor_name
                   FROM patients p LEFT JOIN doctors d ON p.doctor_id = d.id WHERE 1=1`;
        const params = [];
        let i = 1;
        if (search) {
            sql += ` AND (p.first_name ILIKE $${i} OR p.last_name ILIKE $${i} OR p.patient_id ILIKE $${i} OR p.phone ILIKE $${i})`;
            params.push(`%${search}%`);
            i++;
        }
        if (status) {
            sql += ` AND p.status = $${i}`;
            params.push(status);
            i++;
        }
        sql += ` ORDER BY p.id DESC`;
        try {
            const result = await query(sql, params);
            res.json(result.rows);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
});

app.post('/api/patients.php', async (req, res) => {
    const { first_name, last_name, age, gender, blood_group, department, phone, address, status, doctor_id } = req.body;
    if (!first_name || !last_name) return res.status(400).json({ error: 'First name and last name required' });
    try {
        const maxRes = await query(`SELECT COALESCE(MAX(id), 1040) AS max_id FROM patients`);
        const nextId = maxRes.rows[0].max_id + 1;
        const patient_id = `P-${nextId}`;
        const result = await query(
            `INSERT INTO patients (patient_id, first_name, last_name, age, gender, blood_group, department, phone, address, status, doctor_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
            [patient_id, first_name, last_name, age||0, gender||'Male', blood_group||'O+', department||'General', phone||'', address||'', status||'stable', doctor_id||null]
        );
        res.status(201).json({ success: true, id: result.rows[0].id, patient_id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/patients.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const updates = req.body;
    const allowed = ['first_name','last_name','age','gender','blood_group','department','phone','address','status','doctor_id'];
    const fields = [], values = [];
    let i = 1;
    for (const key of allowed) {
        if (updates[key] !== undefined) {
            fields.push(`${key} = $${i}`);
            values.push(updates[key]);
            i++;
        }
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(id);
    const sql = `UPDATE patients SET ${fields.join(', ')} WHERE id = $${i}`;
    try {
        await query(sql, values);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/patients.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    try {
        await query(`DELETE FROM patients WHERE id = $1`, [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==================== DOCTORS ====================
app.get('/api/doctors.php', async (req, res) => {
    const id = req.query.id;
    if (id) {
        try {
            const result = await query(`SELECT * FROM doctors WHERE id = $1`, [id]);
            if (result.rows.length) res.json(result.rows[0]);
            else res.status(404).json({ error: 'Doctor not found' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    } else {
        try {
            const result = await query(`SELECT * FROM doctors ORDER BY id ASC`);
            res.json(result.rows);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
});

app.post('/api/doctors.php', async (req, res) => {
    const { first_name, last_name, specialization, experience, email, phone, status } = req.body;
    if (!first_name) return res.status(400).json({ error: 'First name required' });
    try {
        const maxRes = await query(`SELECT COALESCE(MAX(id), 100) AS max_id FROM doctors`);
        const nextId = maxRes.rows[0].max_id + 1;
        const doctor_id = `D-${nextId}`;
        const fullname = `Dr. ${first_name} ${last_name || ''}`.trim();
        let baseUsername = last_name ? (first_name[0] + last_name).toLowerCase() : first_name.toLowerCase();
        let username = baseUsername;
        let counter = 1;
        while (true) {
            const check = await query(`SELECT id FROM users WHERE username = $1`, [username]);
            if (check.rows.length === 0) break;
            username = baseUsername + counter;
            counter++;
        }
        const password = username + '123';
        const userRes = await query(`INSERT INTO users (username, password, role, full_name, email) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [username, password, 'doctor', fullname, email||'']);
        const userId = userRes.rows[0].id;
        const docRes = await query(`INSERT INTO doctors (doctor_id, first_name, last_name, specialization, experience, email, phone, status, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [doctor_id, first_name, last_name||'', specialization||'General Medicine', experience||0, email||'', phone||'', status||'on-duty', userId]);
        res.status(201).json({ success: true, id: docRes.rows[0].id, doctor_id, username, password });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/doctors.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const updates = req.body;
    const allowed = ['first_name','last_name','specialization','experience','email','phone','status'];
    const fields = [], values = [];
    let i = 1;
    for (const key of allowed) {
        if (updates[key] !== undefined) {
            fields.push(`${key} = $${i}`);
            values.push(updates[key]);
            i++;
        }
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(id);
    const sql = `UPDATE doctors SET ${fields.join(', ')} WHERE id = $${i}`;
    try {
        await query(sql, values);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/doctors.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    try {
        const docRes = await query(`SELECT user_id FROM doctors WHERE id = $1`, [id]);
        if (docRes.rows.length && docRes.rows[0].user_id) {
            await query(`DELETE FROM users WHERE id = $1`, [docRes.rows[0].user_id]);
        }
        await query(`DELETE FROM doctors WHERE id = $1`, [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==================== APPOINTMENTS ====================

app.post('/api/appointments.php', async (req, res) => {
    const { patient_id, doctor_id, appt_date, appt_time, visit_type, status, notes } = req.body;
     console.log('📅 Received appointment date:', appt_date);
    if (!patient_id || !doctor_id || !appt_date || !appt_time) return res.status(400).json({ error: 'Missing required fields' });
    try {
        const maxRes = await query(`SELECT COALESCE(MAX(id), 500) AS max_id FROM appointments`);
        const nextId = maxRes.rows[0].max_id + 1;
        const appt_id = `A-${nextId}`;
        const result = await query(`INSERT INTO appointments (appt_id, patient_id, doctor_id, appt_date, appt_time, visit_type, status, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [appt_id, patient_id, doctor_id, appt_date, appt_time, visit_type||'OPD', status||'scheduled', notes||'']);
        res.status(201).json({ success: true, id: result.rows[0].id, appt_id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/appointments.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const updates = req.body;
    const allowed = ['patient_id','doctor_id','appt_date','appt_time','visit_type','status','notes'];
    const fields = [], values = [];
    let i = 1;
    for (const key of allowed) {
        if (updates[key] !== undefined) {
            fields.push(`${key} = $${i}`);
            values.push(updates[key]);
            i++;
        }
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(id);
    const sql = `UPDATE appointments SET ${fields.join(', ')} WHERE id = $${i}`;
    try {
        await query(sql, values);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/appointments.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    try {
        await query(`DELETE FROM appointments WHERE id = $1`, [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==================== BILLING ====================
app.get('/api/appointments.php', async (req, res) => {
    const id = req.query.id;
    const date = req.query.date;
    const doctor_id = req.query.doctor_id;
    let sql = `SELECT a.*,
               CONCAT(p.first_name,' ',p.last_name) AS patient_name,
               CONCAT('Dr. ',d.first_name,' ',d.last_name) AS doctor_name,
               TO_CHAR(a.appt_date, 'YYYY-MM-DD') AS appt_date   -- ✅ formats date as string
               FROM appointments a
               JOIN patients p ON a.patient_id = p.id
               JOIN doctors d ON a.doctor_id = d.id
               WHERE 1=1`;
    const params = [];
    let i = 1;
    if (id) {
        sql += ` AND a.id = $${i}`;
        params.push(id);
        i++;
    }
    if (date) {
        sql += ` AND a.appt_date = $${i}`;
        params.push(date);
        i++;
    }
    if (doctor_id) {
        sql += ` AND a.doctor_id = $${i}`;
        params.push(doctor_id);
        i++;
    }
    sql += ` ORDER BY a.appt_date ASC, a.appt_time ASC`;
    try {
        const result = await query(sql, params);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/billing.php', async (req, res) => {
    const { patient_id, consult_fee, medicine_cost, lab_fee, room_charges, status } = req.body;
    if (!patient_id) return res.status(400).json({ error: 'patient_id required' });
    try {
        const maxRes = await query(`SELECT COALESCE(MAX(id), 2040) AS max_id FROM bills`);
        const nextId = maxRes.rows[0].max_id + 1;
        const bill_id = `B-${nextId}`;
        const bill_date = new Date().toISOString().slice(0,10);
        const result = await query(`INSERT INTO bills (bill_id, patient_id, consult_fee, medicine_cost, lab_fee, room_charges, status, bill_date) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [bill_id, patient_id, consult_fee||0, medicine_cost||0, lab_fee||0, room_charges||0, status||'pending', bill_date]);
        res.status(201).json({ success: true, id: result.rows[0].id, bill_id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/billing.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'Nothing to update' });
    try {
        await query(`UPDATE bills SET status = $1 WHERE id = $2`, [status, id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/billing.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    try {
        await query(`DELETE FROM bills WHERE id = $1`, [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/api/billing.php', async (req, res) => {
    try {
        const result = await query(`
            SELECT b.*, 
            CONCAT(p.first_name,' ',p.last_name) AS patient_name,
            (b.consult_fee + b.medicine_cost + b.lab_fee + b.room_charges) * 1.05 AS total
            FROM bills b
            JOIN patients p ON b.patient_id = p.id
            ORDER BY b.id DESC
        `);
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});
// ==================== PRESCRIPTIONS ====================
app.get('/api/prescriptions.php', async (req, res) => {
    const id = req.query.id;
    const doctor_id = req.query.doctor_id;
    let sql = `SELECT rx.*,
               CONCAT(p.first_name,' ',p.last_name) AS patient_name,
               CONCAT('Dr. ',d.first_name,' ',d.last_name) AS doctor_name
               FROM prescriptions rx
               JOIN patients p ON rx.patient_id = p.id
               JOIN doctors d ON rx.doctor_id = d.id
               WHERE 1=1`;
    const params = [];
    let i = 1;
    if (id) {
        sql += ` AND rx.id = $${i}`;
        params.push(id);
        i++;
    }
    if (doctor_id) {
        sql += ` AND rx.doctor_id = $${i}`;
        params.push(doctor_id);
        i++;
    }
    sql += ` ORDER BY rx.id DESC`;
    try {
        const result = await query(sql, params);
        const rows = result.rows.map(row => ({
            ...row,
            medicines_array: row.medicines ? row.medicines.split('|') : []
        }));
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/prescriptions.php', async (req, res) => {
    const { patient_id, doctor_id, diagnosis, medicines, notes } = req.body;
    if (!patient_id || !doctor_id) return res.status(400).json({ error: 'patient_id and doctor_id required' });
    try {
        const maxRes = await query(`SELECT COALESCE(MAX(id), 300) AS max_id FROM prescriptions`);
        const nextId = maxRes.rows[0].max_id + 1;
        const rx_id = `RX-${nextId}`;
        const meds_str = Array.isArray(medicines) ? medicines.join('|') : (medicines || '');
        const result = await query(`INSERT INTO prescriptions (rx_id, patient_id, doctor_id, diagnosis, medicines, notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [rx_id, patient_id, doctor_id, diagnosis||'', meds_str, notes||'']);
        res.status(201).json({ success: true, id: result.rows[0].id, rx_id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/prescriptions.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const updates = req.body;
    const fields = [], values = [];
    let i = 1;
    if (updates.diagnosis !== undefined) { fields.push(`diagnosis = $${i}`); values.push(updates.diagnosis); i++; }
    if (updates.notes !== undefined) { fields.push(`notes = $${i}`); values.push(updates.notes); i++; }
    if (updates.patient_id !== undefined) { fields.push(`patient_id = $${i}`); values.push(updates.patient_id); i++; }
    if (updates.doctor_id !== undefined) { fields.push(`doctor_id = $${i}`); values.push(updates.doctor_id); i++; }
    if (updates.medicines !== undefined) {
        const meds_str = Array.isArray(updates.medicines) ? updates.medicines.join('|') : updates.medicines;
        fields.push(`medicines = $${i}`);
        values.push(meds_str);
        i++;
    }
    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });
    values.push(id);
    const sql = `UPDATE prescriptions SET ${fields.join(', ')} WHERE id = $${i}`;
    try {
        await query(sql, values);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/prescriptions.php', async (req, res) => {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    try {
        await query(`DELETE FROM prescriptions WHERE id = $1`, [id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==================== FORGOT PASSWORD (TEST MODE) ====================
app.post('/api/check_user.php', async (req, res) => {
    const { username } = req.body;
    if (!username) return res.status(400).json({ success: false, message: 'Username required' });
    try {
        const result = await query(`SELECT email FROM users WHERE username = $1`, [username]);
        if (result.rows.length) res.json({ success: true, email: result.rows[0].email });
        else res.json({ success: false, message: 'Username not found' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});


app.post('/api/forgot_password.php', async (req, res) => {
    const { username, email } = req.body;
    console.log('🔍 Forgot password request:', { username, email });

    if (!username || !email) {
        return res.status(400).json({ error: 'Username and email required' });
    }

    try {
        // Case-insensitive email match
        const userRes = await query(
            `SELECT id, email FROM users WHERE username = $1 AND LOWER(email) = LOWER($2)`,
            [username, email]
        );
        if (userRes.rows.length === 0) {
            console.log('❌ User not found');
            return res.status(404).json({ error: 'No user found with these credentials' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000);
        const expiresAt = new Date(Date.now() + 5*60000).toISOString().slice(0,19).replace('T',' ');
        await query(`DELETE FROM password_resets WHERE username = $1`, [username]);
        await query(`INSERT INTO password_resets (username, email, otp, expires_at) VALUES ($1,$2,$3,$4)`, [username, email, otp.toString(), expiresAt]);

        // Try to send real email
        let emailSent = false;
        try {
            const info = await transporter.sendMail({
                from: `"MediCare HMS" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: 'Password Reset OTP',
                html: `<h2>Password Reset Request</h2><p>Hello <strong>${username}</strong>,</p><p>Your OTP is: <strong style="font-size:24px;color:#2563EB;">${otp}</strong></p><p>Valid for 5 minutes.</p>`
            });
            console.log('✅ Email sent successfully:', info.response);
            emailSent = true;
        } catch (emailErr) {
            console.error('❌ Email send failed:', emailErr.message);
        }

        // Always return OTP in response so frontend can show it
        res.json({
            success: true,
            otp: otp,
            emailSent: emailSent,
            message: emailSent ? 'OTP sent to your email' : 'OTP generated (demo mode)'
        });
    } catch (err) {
        console.error('❌ Server error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});


app.post('/api/verify_otp.php', async (req, res) => {
    const { username, otp } = req.body;
    if (!username || !otp) return res.status(400).json({ error: 'Username and OTP required' });
    try {
        const result = await query(`SELECT * FROM password_resets WHERE username = $1 AND otp = $2 AND expires_at > NOW()`, [username, otp]);
        if (result.rows.length) res.json({ success: true });
        else res.json({ success: false, message: 'Invalid or expired OTP' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/reset_password.php', async (req, res) => {
    const { username, newPassword } = req.body;
    if (!username || !newPassword) return res.status(400).json({ error: 'Username and password required' });
    try {
        await query(`UPDATE users SET password = $1 WHERE username = $2`, [newPassword, username]);
        await query(`DELETE FROM password_resets WHERE username = $1`, [username]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Database error' });
    }
});


// ==================== DASHBOARD STATS FOR LOGIN PAGE ====================
app.get('/api/stats.php', async (req, res) => {
    console.log('📊 Stats endpoint called');
    try {
        const patients = await pool.query(`SELECT COUNT(*) as total FROM patients`);
        const doctors = await pool.query(`SELECT COUNT(*) as total FROM doctors`);
        const appointments = await pool.query(`SELECT COUNT(*) as total FROM appointments`);
        
        res.json({
            success: true,
            total_patients: parseInt(patients.rows[0].total),
            total_doctors: parseInt(doctors.rows[0].total),
            total_appointments: parseInt(appointments.rows[0].total)
        });
    } catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});




// ==================== START SERVER ====================
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});


// ==================== DASHBOARD STATS FOR LOGIN PAGE ====================
app.get('/api/stats.php', async (req, res) => {
    try {
        const patients = await query(`SELECT COUNT(*) as total FROM patients`);
        const doctors = await query(`SELECT COUNT(*) as total FROM doctors`);
        const appointments = await query(`SELECT COUNT(*) as total FROM appointments`);
        
        res.json({
            success: true,
            total_patients: parseInt(patients.rows[0].total),
            total_doctors: parseInt(doctors.rows[0].total),
            total_appointments: parseInt(appointments.rows[0].total)
        });
    } catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});