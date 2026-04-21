/* ============================================================
   js/admin.js — Admin Dashboard (COMPLETELY FIXED)
============================================================ */

let _allPatients = [];
let _allDoctors = [];
let _allAppointments = [];
let _allBills = [];

async function renderAdminApp() {
    console.log('✅ renderAdminApp called');
    
    // Build navigation tabs
    const topbarNav = document.getElementById('topbar-nav');
    if (topbarNav) {
        topbarNav.innerHTML = `
            <button class="topbar-btn active" onclick="switchAdminTab('dash')">📊 Dashboard</button>
            <button class="topbar-btn" onclick="switchAdminTab('patients')">👥 Patients</button>
            <button class="topbar-btn" onclick="switchAdminTab('doctors')">🩺 Doctors</button>
            <button class="topbar-btn" onclick="switchAdminTab('bills')">🧾 Bills</button>
            <button class="topbar-btn" onclick="switchAdminTab('reports')">📈 Reports</button>
        `;
    }

    // Main content with all sections
    const mainContent = document.getElementById('main-content');
    if (mainContent) {
        mainContent.innerHTML = `
            <!-- Dashboard Section -->
            <div class="section active" id="sec-dash">
                <div class="page-header"><h1>Admin Dashboard</h1><p id="dash-date"></p></div>
                <div class="stats-grid stats-grid-4" id="dash-stats">
                    <div class="stat-card"><div class="s-label">Loading...</div><div class="s-value">—</div></div>
                </div>
                <div class="grid-2" style="margin-top:16px" id="dash-recents">
                    <div class="card"><div class="card-title">📋 Recent Patients</div><div id="recent-patients">Loading...</div></div>
                    <div class="card"><div class="card-title">💰 Recent Bills</div><div id="recent-bills">Loading...</div></div>
                </div>
                <div class="card" style="margin-top:16px">
                    <div class="card-title">Quick Actions</div>
                    <div class="quick-actions">
                        <button class="btn btn-primary" onclick="openPatientRegisterModal()">+ Register Patient</button>
                        <button class="btn btn-primary" onclick="openDoctorAddModal()">+ Add Doctor</button>
                        <button class="btn" onclick="openAppointmentModal()">📅 Book Appointment</button>
                        <button class="btn" onclick="openBillGenerateModal()">🧾 Generate Bill</button>
                    </div>
                </div>
            </div>

            <!-- Patients Section -->
            <div class="section" id="sec-patients">
                <div class="page-header-row">
                    <div><h1>Patient Management</h1><p>All registered patients</p></div>
                    <button class="btn btn-primary" onclick="openPatientRegisterModal()">+ Register Patient</button>
                </div>
                <div class="card">
                    <div class="search-row">
                        <div class="search-input">
                            <input class="input" id="patient-search" placeholder="Search by name or ID..." oninput="searchPatientsList(this.value)">
                        </div>
                        <select class="select" style="width:160px" id="patient-status-filter" onchange="filterPatientsByStatus(this.value)">
                            <option value="">All Status</option>
                            <option value="stable">Stable</option>
                            <option value="critical">Critical</option>
                            <option value="observation">Observation</option>
                            <option value="discharged">Discharged</option>
                        </select>
                    </div>
                    <div class="table-wrap">
                        <table class="table">
                            <thead><tr><th>ID</th><th>Patient</th><th>Age</th><th>Gender</th><th>Blood</th><th>Department</th><th>Status</th><th>Action</th></tr></thead>
                            <tbody id="patients-tbody"><tr><td colspan="8" style="text-align:center">Loading...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Doctors Section -->
            <div class="section" id="sec-doctors">
                <div class="page-header-row">
                    <div><h1>Doctor Management</h1><p>All medical staff</p></div>
                    <button class="btn btn-primary" onclick="openDoctorAddModal()">+ Add Doctor</button>
                </div>
                <div class="card">
                    <div class="search-row">
                        <div class="search-input">
                            <input class="input" id="doctor-search" placeholder="Search doctors..." oninput="searchDoctorsList(this.value)">
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table class="table">
                            <thead><tr><th>ID</th><th>Doctor</th><th>Specialization</th><th>Experience</th><th>Phone</th><th>Status</th><th>Actions</th></tr></thead>
                            <tbody id="doctors-tbody"><tr><td colspan="7" style="text-align:center">Loading...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Bills Section -->
            <div class="section" id="sec-bills">
                <div class="page-header-row">
                    <div><h1>Billing</h1></div>
                    <button class="btn btn-primary" onclick="openBillGenerateModal()">+ Generate Bill</button>
                </div>
                <div class="card">
                    <div class="table-wrap">
                        <table class="table">
                            <thead><tr><th>Bill ID</th><th>Patient</th><th>Date</th><th>Consult</th><th>Medicine</th><th>Lab</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                            <tbody id="bills-tbody"><tr><td colspan="9" style="text-align:center">Loading...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Reports Section -->
            <div class="section" id="sec-reports">
                <div class="page-header"><h1>Reports & Analytics</h1><p>Hospital performance overview</p></div>
                <div class="stats-grid stats-grid-4" id="reports-stats"><div class="stat-card"><div class="s-label">Loading...</div></div></div>
                <div class="card" style="margin-top:16px">
                    <div class="card-title">Patient Status Breakdown</div>
                    <div id="reports-breakdown">Loading...</div>
                </div>
            </div>
        `;
    }

    // Load all data
    await loadDashboardData();
    await loadPatientsData();
    await loadDoctorsData();
    await loadBillsData();
}

// ========== TAB SWITCHING ==========
function switchAdminTab(tab) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    const sec = document.getElementById(`sec-${tab}`);
    if (sec) sec.classList.add('active');
    
    document.querySelectorAll('.topbar-btn').forEach(btn => btn.classList.remove('active'));
    if (event && event.target) event.target.classList.add('active');
    
    if (tab === 'dash') loadDashboardData();
    else if (tab === 'patients') loadPatientsData();
    else if (tab === 'doctors') loadDoctorsData();
    else if (tab === 'bills') loadBillsData();
    else if (tab === 'reports') loadReportsData();
}

// ========== DASHBOARD ==========
async function loadDashboardData() {
    const dateEl = document.getElementById('dash-date');
    if (dateEl) dateEl.textContent = new Date().toDateString();
    
    showLoader();
    try {
        const [patients, doctors, appointments, bills] = await Promise.all([
            API.patients.getAll(),
            API.doctors.getAll(),
            API.appointments.getAll(),
            API.billing.getAll()
        ]);

        const today = new Date().toISOString().split('T')[0];
        const todayAppointments = appointments.filter(a => a.appt_date === today);
        const onDuty = doctors.filter(d => d.status === 'on-duty').length;
        const pendingBills = bills.filter(b => b.status === 'pending').length;
        const criticalPatients = patients.filter(p => p.status === 'critical').length;

        document.getElementById('dash-stats').innerHTML = `
            <div class="stat-card"><div class="s-label">Total Patients</div><div class="s-value" style="color:#2563EB">${patients.length}</div><div class="s-change">${criticalPatients} critical</div></div>
            <div class="stat-card"><div class="s-label">Today's Appointments</div><div class="s-value" style="color:#7C3AED">${todayAppointments.length}</div><div class="s-change">Scheduled today</div></div>
            <div class="stat-card"><div class="s-label">Doctors On Duty</div><div class="s-value" style="color:#0891B2">${onDuty}</div><div class="s-change">${doctors.length} total</div></div>
            <div class="stat-card"><div class="s-label">Pending Bills</div><div class="s-value" style="color:#D97706">${pendingBills}</div><div class="s-change">Awaiting payment</div></div>
        `;

        const recentPatients = patients.slice(0, 5);
        document.getElementById('recent-patients').innerHTML = `
            <div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Patient</th><th>Department</th><th>Status</th></tr></thead><tbody>
                ${recentPatients.map(p => `<tr><td>${p.patient_id}</td><td><b>${p.first_name} ${p.last_name}</b></td><td>${p.department}</td><td>${statusBadge(p.status)}</td></tr>`).join('')}
                ${recentPatients.length === 0 ? '<tr><td colspan="4" style="text-align:center">No patients found</td></tr>' : ''}
            </tbody></table></div>
        `;

        const recentBills = bills.slice(0, 5);
        document.getElementById('recent-bills').innerHTML = `
            <div class="table-wrap"><table class="table"><thead><tr><th>Bill ID</th><th>Patient</th><th>Total</th><th>Status</th></tr></thead><tbody>
                ${recentBills.map(b => `<tr><td>${b.bill_id || 'N/A'}</td><td><b>${b.patient_name || '—'}</b></td><td><b>₹${parseFloat(b.total || 0).toLocaleString('en-IN')}</b></td><td>${statusBadge(b.status)}</td></tr>`).join('')}
                ${recentBills.length === 0 ? '<tr><td colspan="4" style="text-align:center">No bills found</td></tr>' : ''}
            </tbody></table></div>
        `;
    } catch(e) {
        console.error('Dashboard error:', e);
        document.getElementById('dash-stats').innerHTML = `<div class="card" style="grid-column:1/-1;color:var(--red)">Error: ${e.message}</div>`;
    } finally {
        hideLoader();
    }
}

// ========== PATIENTS ==========
async function loadPatientsData(search = '', status = '') {
    const tbody = document.getElementById('patients-tbody');
    if (!tbody) return;
    
    showLoader();
    try {
        const patients = await API.patients.getAll(search, status);
        _allPatients = patients;
        
        if (!patients.length) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center">No patients found</td></tr>';
            return;
        }
        
        tbody.innerHTML = patients.map(p => `
            <tr>
                <td>${p.patient_id}</td>
                <td><b>${p.first_name} ${p.last_name}</b><br><small style="color:var(--muted)">${p.phone}</small></td>
                <td>${p.age}</td>
                <td>${p.gender}</td>
                <td>${p.blood_group}</td>
                <td>${p.department}</td>
                <td>${statusBadge(p.status)}</td>
                <td>
                    <button class="btn btn-sm" style="color:#2563EB;background:#EFF6FF" onclick="viewPatientDetail(${p.id})">👁️ View</button>
                    ${p.status !== 'discharged' ? `<button class="btn btn-sm btn-danger" onclick="dischargePatientById(${p.id})">Discharge</button>` : ''}
                </td>
            </tr>
        `).join('');
    } catch(e) {
        console.error('Patients error:', e);
        tbody.innerHTML = `<tr><td colspan="8" style="color:var(--red);text-align:center">Error: ${e.message}</td></tr>`;
    } finally {
        hideLoader();
    }
}

function searchPatientsList(val) {
    clearTimeout(window.pSearchTimer);
    window.pSearchTimer = setTimeout(() => {
        const status = document.getElementById('patient-status-filter')?.value || '';
        loadPatientsData(val, status);
    }, 300);
}

function filterPatientsByStatus(status) {
    const search = document.getElementById('patient-search')?.value || '';
    loadPatientsData(search, status);
}

async function dischargePatientById(id) {
    if (!confirm('Are you sure you want to discharge this patient?')) return;
    showLoader();
    try {
        await API.patients.update(id, { status: 'discharged' });
        showToast('Patient discharged successfully', 'success');
        await loadPatientsData();
        await loadDashboardData();
    } catch(e) {
        showToast('Failed: ' + e.message, 'error');
    } finally {
        hideLoader();
    }
}

async function viewPatientDetail(id) {
    const p = _allPatients.find(x => x.id == id);
    if (!p) { showToast('Patient not found', 'error'); return; }
    
    const appts = await API.appointments.getAll();
    const patAppts = appts.filter(a => String(a.patient_id) === String(p.id));
    
    const modalHtml = `
        <div class="modal-overlay open" id="patient-detail-modal">
            <div class="modal-box wide" style="max-width:580px;max-height:85vh;overflow-y:auto">
                <div class="modal-title">👁️ Patient Detail — ${p.first_name} ${p.last_name}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">
                    <div style="background:var(--bg);padding:9px 12px;border-radius:8px"><div style="font-size:10px;color:var(--muted)">Patient ID</div><div>${p.patient_id}</div></div>
                    <div style="background:var(--bg);padding:9px 12px;border-radius:8px"><div style="font-size:10px;color:var(--muted)">Age / Gender</div><div>${p.age} yrs / ${p.gender}</div></div>
                    <div style="background:var(--bg);padding:9px 12px;border-radius:8px"><div style="font-size:10px;color:var(--muted)">Blood Group</div><div>${p.blood_group}</div></div>
                    <div style="background:var(--bg);padding:9px 12px;border-radius:8px"><div style="font-size:10px;color:var(--muted)">Department</div><div>${p.department}</div></div>
                    <div style="background:var(--bg);padding:9px 12px;border-radius:8px"><div style="font-size:10px;color:var(--muted)">Phone</div><div>${p.phone}</div></div>
                    <div style="background:var(--bg);padding:9px 12px;border-radius:8px"><div style="font-size:10px;color:var(--muted)">Status</div><div>${statusBadge(p.status)}</div></div>
                </div>
                <div style="font-size:13px;font-weight:600;margin-bottom:8px">Appointments</div>
                ${patAppts.length ? `
                    <div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Date</th><th>Doctor</th><th>Type</th><th>Status</th></tr></thead><tbody>
                        ${patAppts.map(a => `<tr><td>${a.appt_id}</td><td>${a.appt_date}</td><td>${a.doctor_name || '—'}</td><td>${a.visit_type}</td><td>${statusBadge(a.status)}</td></tr>`).join('')}
                    </tbody></table></div>
                ` : '<p style="color:var(--muted)">No appointments found.</p>'}
                <div class="modal-footer">
                    <button class="btn" onclick="closePatientDetailModal()">Close</button>
                </div>
            </div>
        </div>
    `;
    
    let existing = document.getElementById('patient-detail-modal');
    if (existing) existing.remove();
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closePatientDetailModal() {
    const modal = document.getElementById('patient-detail-modal');
    if (modal) modal.remove();
}

// ========== DOCTORS ==========
async function loadDoctorsData() {
    const tbody = document.getElementById('doctors-tbody');
    if (!tbody) return;
    
    showLoader();
    try {
        _allDoctors = await API.doctors.getAll();
        
        if (!_allDoctors.length) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center">No doctors found</td></tr>';
            return;
        }
        
        tbody.innerHTML = _allDoctors.map(d => `
            <tr>
                <td><span class="badge badge-blue">${d.doctor_id}</span></td>
                <td><b>Dr. ${d.first_name} ${d.last_name}</b><br><small style="color:var(--muted)">${d.email || '—'}</small></td>
                <td>${d.specialization}</td>
                <td>${d.experience} yrs</td>
                <td>${d.phone || '—'}</td>
                <td>${statusBadge(d.status)}</td>
                <td>
                    <div style="display:flex;gap:6px">
                        <button class="btn btn-sm" style="color:#2563EB;background:#EFF6FF" onclick="editDoctorById(${d.id})">✏️ Edit</button>
                        <button class="btn btn-sm btn-danger" onclick="deleteDoctorById(${d.id})">🗑️ Delete</button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch(e) {
        console.error('Doctors error:', e);
        tbody.innerHTML = `<tr><td colspan="7" style="color:var(--red);text-align:center">Error: ${e.message}</td></tr>`;
    } finally {
        hideLoader();
    }
}

function searchDoctorsList(val) {
    const q = val.toLowerCase();
    const filtered = _allDoctors.filter(d => 
        (d.first_name + ' ' + d.last_name).toLowerCase().includes(q) ||
        d.specialization.toLowerCase().includes(q)
    );
    
    const tbody = document.getElementById('doctors-tbody');
    if (!tbody) return;
    
    if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center">No doctors found</td></tr>';
        return;
    }
    
    tbody.innerHTML = filtered.map(d => `
        <tr>
            <td><span class="badge badge-blue">${d.doctor_id}</span></td>
            <td><b>Dr. ${d.first_name} ${d.last_name}</b><br><small>${d.email || '—'}</small></td>
            <td>${d.specialization}</td>
            <td>${d.experience} yrs</td>
            <td>${d.phone || '—'}</td>
            <td>${statusBadge(d.status)}</td>
            <td><button class="btn btn-sm btn-danger" onclick="deleteDoctorById(${d.id})">🗑️ Delete</button></td>
        </tr>
    `).join('');
}

async function deleteDoctorById(id) {
    const doctor = _allDoctors.find(d => d.id == id);
    if (!confirm(`Are you sure you want to delete Dr. ${doctor?.first_name} ${doctor?.last_name}?`)) return;
    
    showLoader();
    try {
        await API.doctors.delete(id);
        showToast('Doctor deleted successfully', 'success');
        await loadDoctorsData();
        await loadDashboardData();
    } catch(e) {
        showToast('Failed: ' + e.message, 'error');
    } finally {
        hideLoader();
    }
}

async function editDoctorById(id) {
    console.log('✏️ Editing doctor:', id);
    
    try {
        const doctors = await API.doctors.getAll();
        const doctor = doctors.find(d => d.id == id);
        
        if (!doctor) {
            showToast('Doctor not found', 'error');
            return;
        }
        
        // Fill the form
        document.getElementById('dc-fname').value = doctor.first_name;
        document.getElementById('dc-lname').value = doctor.last_name;
        document.getElementById('dc-exp').value = doctor.experience;
        document.getElementById('dc-email').value = doctor.email || '';
        document.getElementById('dc-phone').value = doctor.phone || '';
        document.getElementById('dc-spec').value = doctor.specialization;
        document.getElementById('dc-status').value = doctor.status;
        
        // Store edit ID
        document.getElementById('doc-edit-id').value = id;
        
        // Change title and button
        document.getElementById('doc-modal-title').textContent = 'Edit Doctor';
        document.getElementById('doc-save-btn').textContent = 'Update Doctor';
        
        openModal('modal-doctor');
        
    } catch(e) {
        console.error('Edit error:', e);
        showToast('Error loading doctor: ' + e.message, 'error');
    }
}

async function submitSaveDoctor() {
    console.log('🟢 submitSaveDoctor called - START');
    
    try {
        // Get form values
        const fname = document.getElementById('dc-fname')?.value.trim();
        const lname = document.getElementById('dc-lname')?.value.trim();
        const specialization = document.getElementById('dc-spec')?.value;
        const experience = parseInt(document.getElementById('dc-exp')?.value) || 0;
        const email = document.getElementById('dc-email')?.value.trim();
        const phone = document.getElementById('dc-phone')?.value.trim();
        const status = document.getElementById('dc-status')?.value;
        
        console.log('Form values:', { fname, lname, specialization, experience, email, phone, status });
        
        // Validation
        if (!fname) {
            showToast('First name is required', 'error');
            return;
        }
        
        const data = {
            first_name: fname,
            last_name: lname || '',
            specialization: specialization || 'General Medicine',
            experience: experience,
            email: email || '',
            phone: phone || '',
            status: status || 'on-duty'
        };
        
        console.log('Sending data to API:', data);
        showLoader();
        
        // Call API
        const result = await API.doctors.create(data);
        console.log('API Response:', result);
        
        if (result && result.success !== false) {
            showToast(`✅ Doctor added successfully! ID: ${result.doctor_id}`, 'success');
            
            // Show credentials if available
            if (result.username && result.password) {
                showDoctorCredentials(
                    `Dr. ${fname} ${lname}`,
                    result.doctor_id,
                    result.username,
                    result.password
                );
            }
            
            // Close modal
            closeModal('modal-doctor');
            
            // Reset form
            document.getElementById('dc-fname').value = '';
            document.getElementById('dc-lname').value = '';
            document.getElementById('dc-exp').value = '';
            document.getElementById('dc-email').value = '';
            document.getElementById('dc-phone').value = '';
            if (document.getElementById('dc-spec')) document.getElementById('dc-spec').selectedIndex = 0;
            if (document.getElementById('dc-status')) document.getElementById('dc-status').selectedIndex = 0;
            
            // Refresh doctors list
            await loadDoctorsData();
            await loadDashboardData();
        } else {
            throw new Error(result?.error || 'Unknown error');
        }
        
    } catch(e) {
        console.error('❌ Submit doctor error:', e);
        showToast('Failed to add doctor: ' + (e.message || 'Server error'), 'error');
    } finally {
        hideLoader();
    }
}

// ========== BILLS ==========
async function loadBillsData() {
    const tbody = document.getElementById('bills-tbody');
    if (!tbody) return;
    
    showLoader();
    try {
        _allBills = await API.billing.getAll();
        
        if (!_allBills.length) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center">No bills found</td></tr>';
            return;
        }
        
        tbody.innerHTML = _allBills.map(b => {
            let formattedDate = b.bill_date || '';
            if (formattedDate.includes('T')) formattedDate = formattedDate.split('T')[0];
            
            return `
                <tr>
                    <td>${b.bill_id || 'N/A'}</td>
                    <td>${b.patient_name || '—'}</td>
                    <td>${formattedDate}</td>
                    <td>₹${b.consult_fee || 0}</td>
                    <td>₹${b.medicine_cost || 0}</td>
                    <td>₹${b.lab_fee || 0}</td>
                    <td><b>₹${parseFloat(b.total || 0).toLocaleString('en-IN')}</b></td>
                    <td>${statusBadge(b.status)}</td>
                    <td>${b.status !== 'paid' ? `<button class="btn btn-sm btn-success" onclick="markBillAsPaid(${b.id})">Mark Paid</button>` : '—'}</td>
                </tr>
            `;
        }).join('');
    } catch(e) {
        console.error('Bills error:', e);
        tbody.innerHTML = `<tr><td colspan="9" style="color:var(--red);text-align:center">Error: ${e.message}</td></tr>`;
    } finally {
        hideLoader();
    }
}

async function markBillAsPaid(id) {
    showLoader();
    try {
        await API.billing.update(id, { status: 'paid' });
        showToast('Bill marked as paid', 'success');
        await loadBillsData();
        await loadDashboardData();
    } catch(e) {
        showToast('Failed: ' + e.message, 'error');
    } finally {
        hideLoader();
    }
}

// ========== REPORTS ==========
async function loadReportsData() {
    const statsEl = document.getElementById('reports-stats');
    if (!statsEl) return;
    
    showLoader();
    try {
        const [patients, doctors, bills, appointments] = await Promise.all([
            API.patients.getAll(),
            API.doctors.getAll(),
            API.billing.getAll(),
            API.appointments.getAll()
        ]);

        const totalRevenue = bills.filter(b => b.status === 'paid').reduce((sum, b) => sum + parseFloat(b.total || 0), 0);
        const critical = patients.filter(p => p.status === 'critical').length;

        statsEl.innerHTML = `
            <div class="stat-card"><div class="s-label">Total Patients</div><div class="s-value" style="color:#2563EB">${patients.length}</div></div>
            <div class="stat-card"><div class="s-label">Total Doctors</div><div class="s-value" style="color:#059669">${doctors.length}</div><div class="s-change">${doctors.filter(d => d.status === 'on-duty').length} on duty</div></div>
            <div class="stat-card"><div class="s-label">Revenue Collected</div><div class="s-value" style="color:#059669">₹${Math.round(totalRevenue).toLocaleString('en-IN')}</div></div>
            <div class="stat-card"><div class="s-label">Total Appointments</div><div class="s-value" style="color:#7C3AED">${appointments.length}</div></div>
        `;

        const statusGroups = {};
        patients.forEach(p => { statusGroups[p.status] = (statusGroups[p.status] || 0) + 1; });
        
        document.getElementById('reports-breakdown').innerHTML = Object.entries(statusGroups).map(([s, c]) => `
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
                <span style="width:100px;font-size:12px;color:var(--muted)">${s.charAt(0).toUpperCase() + s.slice(1)}</span>
                <div class="progress-wrap" style="flex:1"><div class="progress-fill" style="width:${Math.round(c/patients.length*100)}%;background:#2563EB"></div></div>
                <span style="font-size:12px;font-weight:600;width:20px">${c}</span>
            </div>
        `).join('');
    } catch(e) {
        console.error('Reports error:', e);
        statsEl.innerHTML = '<div class="card" style="grid-column:1/-1;color:var(--red)">Failed to load reports</div>';
    } finally {
        hideLoader();
    }
}

// ========== MODAL FUNCTIONS ==========
function openPatientRegisterModal() {
    console.log('✅ Opening patient modal');
    
    const fields = ['p-fname', 'p-lname', 'p-age', 'p-phone', 'p-addr'];
    fields.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    
    if (document.getElementById('p-gender')) document.getElementById('p-gender').selectedIndex = 0;
    if (document.getElementById('p-blood')) document.getElementById('p-blood').selectedIndex = 0;
    if (document.getElementById('p-dept')) document.getElementById('p-dept').selectedIndex = 0;
    
    openModal('modal-patient');
}

function openDoctorAddModal() {
    console.log('✅ Opening doctor add modal');
    
    // Clear all form fields
    const fnameInput = document.getElementById('dc-fname');
    const lnameInput = document.getElementById('dc-lname');
    const expInput = document.getElementById('dc-exp');
    const emailInput = document.getElementById('dc-email');
    const phoneInput = document.getElementById('dc-phone');
    
    if (fnameInput) fnameInput.value = '';
    if (lnameInput) lnameInput.value = '';
    if (expInput) expInput.value = '';
    if (emailInput) emailInput.value = '';
    if (phoneInput) phoneInput.value = '';
    
    // Reset selects
    const specSelect = document.getElementById('dc-spec');
    const statusSelect = document.getElementById('dc-status');
    
    if (specSelect) specSelect.selectedIndex = 0;
    if (statusSelect) statusSelect.selectedIndex = 0;
    
    // Clear edit ID
    const editIdInput = document.getElementById('doc-edit-id');
    if (editIdInput) editIdInput.value = '';
    
    // Set title and button text
    const titleEl = document.getElementById('doc-modal-title');
    const saveBtn = document.getElementById('doc-save-btn');
    
    if (titleEl) titleEl.textContent = 'Add New Doctor';
    if (saveBtn) saveBtn.textContent = 'Add Doctor';
    
    // Open modal
    openModal('modal-doctor');
}

function openAppointmentModal() {
    console.log('✅ Opening appointment modal');
    openModal('modal-appt');
}

function openBillGenerateModal() {
    console.log('✅ Opening bill modal');
    openModal('modal-bill');
}

function updateBillPreview() {
    const consult = parseFloat(document.getElementById('b-consult')?.value) || 0;
    const medicine = parseFloat(document.getElementById('b-medicine')?.value) || 0;
    const lab = parseFloat(document.getElementById('b-lab')?.value) || 0;
    const room = parseFloat(document.getElementById('b-room')?.value) || 0;
    
    const subtotal = consult + medicine + lab + room;
    const gst = subtotal * 0.05;
    const total = subtotal + gst;
    
    const subEl = document.getElementById('bill-sub');
    const gstEl = document.getElementById('bill-gst');
    const totalEl = document.getElementById('bill-total');
    
    if (subEl) subEl.textContent = '₹' + subtotal.toLocaleString('en-IN');
    if (gstEl) gstEl.textContent = '₹' + gst.toLocaleString('en-IN');
    if (totalEl) totalEl.textContent = '₹' + total.toLocaleString('en-IN');
}

// ========== MAKE FUNCTIONS GLOBAL ==========
window.renderAdminApp = renderAdminApp;
window.switchAdminTab = switchAdminTab;
window.loadDashboardData = loadDashboardData;
window.loadPatientsData = loadPatientsData;
window.loadDoctorsData = loadDoctorsData;
window.loadBillsData = loadBillsData;
window.loadReportsData = loadReportsData;
window.searchPatientsList = searchPatientsList;
window.filterPatientsByStatus = filterPatientsByStatus;
window.dischargePatientById = dischargePatientById;
window.viewPatientDetail = viewPatientDetail;
window.closePatientDetailModal = closePatientDetailModal;
window.searchDoctorsList = searchDoctorsList;
window.editDoctorById = editDoctorById;
window.deleteDoctorById = deleteDoctorById;
window.submitSaveDoctor = submitSaveDoctor;
window.markBillAsPaid = markBillAsPaid;
window.openPatientRegisterModal = openPatientRegisterModal;
window.openDoctorAddModal = openDoctorAddModal;
window.openAppointmentModal = openAppointmentModal;
window.openBillGenerateModal = openBillGenerateModal;
window.updateBillPreview = updateBillPreview;

console.log('✅ Admin.js loaded successfully');