// ======================== receptionist.js ========================
var editPatientId = null;
var editApptId = null;

// Helper function to escape HTML special characters
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

function loadReceptionistApp() {
    buildNav([
        { id:'tab-r-dash',     label:'Dashboard'    },
        { id:'tab-r-appts',    label:'Appointments' },
        { id:'tab-r-patients', label:'Patients'     },
        { id:'tab-r-billing',  label:'Billing'      },
    ]);
    document.getElementById('main-content').innerHTML =
        '<div class="section active" id="tab-r-dash"></div>' +
        '<div class="section" id="tab-r-appts"></div>' +
        '<div class="section" id="tab-r-patients"></div>' +
        '<div class="section" id="tab-r-billing"></div>';
    TAB_LOADERS = {
        'tab-r-dash':     renderRDash,
        'tab-r-appts':    renderRAppts,
        'tab-r-patients': renderRPatients,
        'tab-r-billing':  renderRBilling,
    };
    renderRDash();
}

// ========== Dashboard ==========
async function renderRDash() {
    var el = document.getElementById('tab-r-dash');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header"><h1>Front Desk Dashboard</h1><p>'+new Date().toDateString()+'</p></div>' +
        '<div class="stats-grid stats-grid-4" id="r-stats"><div class="stat-card"><div class="s-label">Loading...</div></div></div>' +
        '<div class="grid-2" style="margin-top:16px">' +
        '<div class="card"><div class="card-title">Today Queue</div><div id="r-queue">Loading...</div></div>' +
        '<div class="card"><div class="card-title">Quick Actions</div>' +
        '<div style="display:flex;flex-direction:column;gap:10px;margin-top:4px">' +
        '<button class="btn btn-primary" onclick="openPatientModal()">+ Register Patient</button>' +
        '<button class="btn" onclick="openApptModal()">Book Appointment</button>' +
        '<button class="btn" onclick="openBillModal()">Generate Bill</button>' +
        '</div></div></div>';
    showLoader();
    try {
        var today = new Date().toISOString().split('T')[0];
        var pts   = await apiCall('patients.php');
        var appts = await apiCall('appointments.php');
        var bills = await apiCall('billing.php');
        var todayA  = appts.filter(function(a){ return a.appt_date===today; });
        var todayPending = todayA.filter(function(a){ return a.status !== 'done'; });
        var pending = bills.filter(function(b){ return b.status==='pending'; }).length;
        var activePts = pts.filter(function(p){ return p.status !== 'discharged'; });
        document.getElementById('r-stats').innerHTML =
            statCard("Active Patients", activePts.length,'Discharged minus','','#0891B2') +
            statCard("Today's Appts",   todayA.length,  todayPending.length+' remaining', '', '#7C3AED') +
            statCard('Pending Bills',   pending,        'Awaiting',    pending>0?'down':'', '#D97706') +
            statCard('All Patients',    pts.length,     'All time',    '',             '#059669');
        document.getElementById('r-queue').innerHTML = todayA.length ? todayA.map(function(a){
            var dot = {done:'#059669',waiting:'#D97706',emergency:'#DC2626',scheduled:'#0891B2'}[a.status]||'#ccc';
            return '<div class="appt-row">' +
                '<div class="appt-time-col">'+(a.appt_time||'').slice(0,5)+'</div>' +
                '<div class="appt-dot" style="background:'+dot+'"></div>' +
                '<div class="appt-info"><div class="name">'+a.patient_name+'</div><div class="sub">'+a.doctor_name+' - '+a.visit_type+'</div></div>' +
                statusBadge(a.status)+'</div>';
        }).join('') : '<p style="color:var(--muted);padding:12px 0">No appointments today.</p>';
    } catch(e) {
        console.error('Dashboard error:', e);
        showToast('Dashboard load failed: '+e.message, 'error');
    } finally { hideLoader(); }
}

// ========== Appointments (with edit and delete) ==========

async function renderRAppts() {
    var el = document.getElementById('tab-r-appts');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header-row"><div><h1>Appointments</h1></div>' +
        '<button class="btn btn-primary" onclick="openApptModal()">+ New Appointment</button></div>' +
        '<div class="card"><div class="table-wrap"><table class="table">' +
        '<thead><tr><th>ID</th><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Type</th><th>Status</th><th>Action</th></tr></thead>' +
        '<tbody id="rappt-tbody"><tr><td colspan="8" style="text-align:center;padding:20px;color:var(--muted)">Loading...</td></tr></tbody>' +
        '</table></div></div>';
    showLoader();
    try {
        var appts = await apiCall('appointments.php');
        var tbody = document.getElementById('rappt-tbody');
        if (!tbody) return;
        if (!appts.length) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--muted)">No appointments found</td></tr>';
            hideLoader();
            return;
        }
        var html = '';
        for (var i = 0; i < appts.length; i++) {
            var a = appts[i];
            // ✅ Sirf date dikhao, time hatao
            let formattedDate = a.appt_date || '';
            if (formattedDate.includes('T')) {
                formattedDate = formattedDate.split('T')[0];
            }
            // ✅ Time format karo (optional)
            let formattedTime = a.appt_time || '';
            if (formattedTime && formattedTime.length > 5) {
                formattedTime = formattedTime.substring(0, 5);
            }
            var safeName = a.patient_name.replace(/'/g, "\\'");
            html += '<tr>' +
                '<td>' + a.appt_id + '</td>' +
                '<td>' + a.patient_name + '</td>' +
                '<td>' + a.doctor_name + '</td>' +
                '<td>' + formattedDate + '</td>' +
                '<td>' + formattedTime + '</td>' +
                '<td>' + a.visit_type + '</td>' +
                '<td>' + statusBadge(a.status) + '</td>' +
                '<td>' +
                '<button class="btn btn-sm" style="color:#2563EB;background:#EFF6FF" onclick="editAppointment('+a.id+')">✏️ Edit</button> ' +
                '<button class="btn btn-sm btn-danger" onclick="deleteAppointment('+a.id+', \''+safeName+'\')">🗑️ Delete</button>' +
                '</td>' +
                '</tr>';
        }
        tbody.innerHTML = html;
    } catch(e) {
        console.error('Error loading appointments:', e);
        showToast('Failed to load appointments: ' + e.message, 'error');
        var tbody = document.getElementById('rappt-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" style="color:var(--red);padding:20px">Error: '+e.message+'</td></tr>';
    } finally {
        hideLoader();
    }
}


// ========== Delete Appointment ==========
async function deleteAppointment(id, patientName) {
    if (!confirm(`Are you sure you want to delete appointment for ${patientName}? This cannot be undone.`)) return;
    showLoader();
    try {
        await apiCall(`appointments.php?id=${id}`, 'DELETE');
        showToast('Appointment deleted successfully!', 'success');
        renderRAppts();
        renderRDash();
    } catch(e) {
        showToast('Failed to delete: ' + e.message, 'error');
    } finally {
        hideLoader();
    }
}

// ========== Patients (with edit) ==========
async function renderRPatients() {
    var el = document.getElementById('tab-r-patients');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header-row"><div><h1>Patient Registration</h1></div>' +
        '<button class="btn btn-primary" onclick="openPatientModal()">+ Register Patient</button></div>' +
        '<div class="card"><div class="search-row"><div class="search-input">' +
        '<input class="input" id="rpt-search" placeholder="Search..." oninput="searchRPatients(this.value)"></div></div>' +
        '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th>ID</th><th>Patient</th><th>Age</th><th>Blood</th><th>Dept</th><th>Phone</th><th>Status</th><th>Action</th></tr></thead>' +
        '<tbody id="rpt-tbody"><tr><td colspan="8" style="text-align:center;padding:20px;color:var(--muted)">Loading...</td></tr></tbody>' +
        '</table></div></div>';
    showLoader();
    try {
        var pts = await apiCall('patients.php');
        window._rPts = pts;
        var tbody = document.getElementById('rpt-tbody');
        if (!tbody) return;
        if (!pts.length) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--muted)">No patients found</td></tr>';
            hideLoader();
            return;
        }
        var html = '';
        for (var i = 0; i < pts.length; i++) {
            var p = pts[i];
            var lastChange = p.last_modified_by ? '<div style="font-size:10px;color:var(--muted);margin-top:2px">&#9998; '+p.last_modified_by+'</div>' : '';
            var dischargeBtn = (p.status !== 'discharged') ? '<button class="btn btn-sm btn-danger" onclick="receptionistDischarge('+p.id+')">Discharge</button>' : '';
            html += '<tr>' +
                '<td>' + p.patient_id + '</td>' +
                '<td><b>' + p.first_name + ' ' + p.last_name + '</b><br><small style="color:var(--muted)">' + p.phone + '</small>' + lastChange + '</td>' +
                '<td>' + p.age + '</td>' +
                '<td>' + p.blood_group + '</td>' +
                '<td>' + p.department + '</td>' +
                '<td>' + statusBadge(p.status) + '</td>' +
                '<td><div style="display:flex;gap:6px">' +
                '<button class="btn btn-sm" style="color:var(--blue);background:var(--blue-lt);border-color:transparent" onclick="viewPatientDetailR('+p.id+')">&#128065; View</button>' +
                '<button class="btn btn-sm" style="color:#2563EB;background:#EFF6FF" onclick="editPatient('+p.id+')">✏️ Edit</button>' +
                dischargeBtn +
                '</div></td>' +
                '</tr>';
        }
        tbody.innerHTML = html;
    } catch(e) {
        console.error('Error loading patients:', e);
        showToast('Failed to load patients: ' + e.message, 'error');
        var tbody = document.getElementById('rpt-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" style="color:var(--red);padding:20px">Error: '+e.message+'</td></tr>';
    } finally {
        hideLoader();
    }
}

function searchRPatients(v) {
    if (!window._rPts) return;
    var q = v.toLowerCase();
    var tbody = document.getElementById('rpt-tbody');
    if (!tbody) return;
    var rows = tbody.querySelectorAll('tr');
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    }
}

// ========== Billing ==========

async function renderRBilling() {
    var el = document.getElementById('tab-r-billing');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header-row"><div><h1>Billing</h1></div>' +
        '<button class="btn btn-primary" onclick="openBillModal()">+ Generate Bill</button></div>' +
        '<div class="stats-grid stats-grid-3" id="rbill-stats"><div class="stat-card"><div class="s-label">Loading...</div></div></div>' +
        '<div class="card" style="margin-top:0"><div class="table-wrap"><table class="table">' +
        '<thead><tr><th>Bill ID</th><th>Patient</th><th>Date</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>' +
        '<tbody id="rbill-tbody"><tr><td colspan="6" style="text-align:center;padding:20px;color:var(--muted)">Loading...</td></tr></tbody>' +
        '</table></div></div>';
    showLoader();
    try {
        var bills = await apiCall('billing.php');
        var paid  = bills.filter(function(b){ return b.status==='paid'; }).length;
        var pend  = bills.filter(function(b){ return b.status==='pending'; }).length;
        var over  = bills.filter(function(b){ return b.status==='overdue'; }).length;
        var statsDiv = document.getElementById('rbill-stats');
        if (statsDiv) {
            statsDiv.innerHTML =
                statCard('Paid',    paid+' bills', 'Cleared',         'up',          '#059669') +
                statCard('Pending', pend+' bills', 'Awaiting',        '',            '#D97706') +
                statCard('Overdue', over+' bills', 'Follow up',       over>0?'down':'', '#DC2626');
        }
        var tbody = document.getElementById('rbill-tbody');
        if (!tbody) return;
        if (!bills.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">No bills yet</td></tr>';
            hideLoader();
            return;
        }
        var html = '';
        for (var i = 0; i < bills.length; i++) {
            var b = bills[i];
            // ✅ Sirf date dikhao, time hatao
            let formattedDate = b.bill_date || '';
            if (formattedDate.includes('T')) {
                formattedDate = formattedDate.split('T')[0];
            }
            html += '<tr>' +
                '<td>' + b.bill_id + '</td>' +
                '<td>' + (b.patient_name||'-') + '</td>' +
                '<td>' + formattedDate + '</td>' +
                '<td><b>Rs.' + parseFloat(b.total||0).toLocaleString('en-IN') + '</b></td>' +
                '<td>' + statusBadge(b.status) + '</td>' +
                '<td>' + (b.status!=='paid' ? '<button class="btn btn-sm btn-success" onclick="markPaidR('+b.id+')">Mark Paid</button>' : '') + '</td>' +
                '</tr>';
        }
        tbody.innerHTML = html;
    } catch(e) {
        console.error('Error loading bills:', e);
        showToast('Failed to load bills: ' + e.message, 'error');
        var tbody = document.getElementById('rbill-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="color:var(--red);padding:20px">Error: '+e.message+'</td></tr>';
    } finally {
        hideLoader();
    }
}


async function markPaidR(id) {
    showLoader();
    try {
        await apiCall('billing.php?id='+id, 'PUT', { status:'paid' });
        showToast('Paid!', 'success');
        renderRBilling();
    } catch(e) { showToast('Failed', 'error'); } finally { hideLoader(); }
}

// ========== Discharge patient ==========
async function receptionistDischarge(id) {
    if (!confirm('Are you sure you want to discharge this patient?')) return;
    showLoader();
    try {
        var modifiedBy = (currentUser ? currentUser.name : 'Receptionist') + ' (Receptionist)';
        await apiCall('patients.php?id='+id, 'PUT', { status:'discharged', last_modified_by: modifiedBy });
        showToast('Patient discharged!', 'success');
        renderRPatients();
        renderRDash();
    } catch(e) { showToast('Failed: '+e.message, 'error'); }
    finally { hideLoader(); }
}

// ========== Patient Detail Modal ==========
async function viewPatientDetailR(id) {
    showLoader();
    try {
        var pts = await apiCall('patients.php');
        var p = pts.find(function(x){ return x.id == id; });
        if (!p) { showToast('Patient not found', 'error'); return; }
        var appts = await apiCall('appointments.php');
        var patAppts = appts.filter(function(a){ return String(a.patient_id) === String(p.id); });
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay open';
        overlay.id = 'modal-patient-detail-r';
        var rows = [
            ['Patient ID', p.patient_id],
            ['Full Name', p.first_name+' '+p.last_name],
            ['Age / Gender', (p.age||'?')+' yrs / '+(p.gender||'—')],
            ['Blood Group', p.blood_group||'—'],
            ['Department', p.department||'—'],
            ['Phone', p.phone||'—'],
            ['Address', p.address||'—'],
            ['Status', p.status],
            ['Admitted', (p.admitted_at||'').split('T')[0]||'—'],
        ];
        if (p.last_modified_by) rows.push(['&#9998; Last Changed By', '<b style="color:var(--amber)">'+p.last_modified_by+'</b>']);
        overlay.innerHTML =
            '<div class="modal-box wide" style="max-width:580px;max-height:85vh;overflow-y:auto">' +
            '<div class="modal-title">&#128065; Patient Detail &mdash; '+p.first_name+' '+p.last_name+'</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">' +
            rows.map(function(r){
                return '<div style="background:var(--bg);padding:9px 12px;border-radius:8px">' +
                    '<div style="font-size:10px;color:var(--muted);margin-bottom:2px">'+r[0]+'</div>' +
                    '<div style="font-size:13px;font-weight:500">'+r[1]+'</div></div>';
            }).join('') +
            '</div>' +
            '<div style="font-size:13px;font-weight:600;margin-bottom:8px;border-top:1px solid var(--border);padding-top:12px">Appointments</div>' +
            (patAppts.length ?
                '<div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Date</th><th>Doctor</th><th>Type</th><th>Status</th></tr></thead><tbody>' +
                patAppts.map(function(a){
                    return '<tr><td>'+a.appt_id+'</td><td>'+a.appt_date+'</td><td>'+(a.doctor_name||'—')+'</td><td>'+a.visit_type+'</td><td>'+statusBadge(a.status)+'</td></tr>';
                }).join('') + '</tbody></table></div>'
                : '<p style="color:var(--muted);font-size:13px;padding:8px 0">No appointments found.</p>') +
            '<div class="modal-footer"><button class="btn" onclick="document.getElementById(\'modal-patient-detail-r\').remove()">Close</button></div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.addEventListener('click', function(e){ if(e.target===overlay) overlay.remove(); });
    } catch(e) { showToast('Error: '+e.message, 'error'); }
    finally { hideLoader(); }
}

// ========== Edit Patient ==========
// ========== Edit Appointment ==========
async function editAppointment(id) {
    try {
        var appts = await apiCall('appointments.php');
        var appt = appts.find(a => a.id == id);
        if (!appt) return;

        editApptId = id;
        var titleEl = document.getElementById('modal-title-appt');
        if (titleEl) titleEl.innerText = 'Edit Appointment';

        // 1. Populate patient dropdown
        var pts = await apiCall('patients.php');
        var patientSelect = document.getElementById('a-patient');
        if (patientSelect) {
            patientSelect.innerHTML = pts.map(p => `<option value="${p.id}">${p.first_name} ${p.last_name}</option>`).join('');
            patientSelect.value = appt.patient_id; // set selected patient
        }

        // 2. Populate doctor dropdown based on selected patient's department
        await filterDoctorsByPatient(appt.patient_id);

        // 3. Now set the doctor value (after filter)
        var doctorSelect = document.getElementById('a-doctor');
        if (doctorSelect) {
            doctorSelect.value = appt.doctor_id;
        }

        // 4. Set other fields
        document.getElementById('a-date').value = appt.appt_date;
        document.getElementById('a-time').value = appt.appt_time;
        document.getElementById('a-type').value = appt.visit_type;
        document.getElementById('a-notes').value = appt.notes;

        // 5. Attach change event to patient dropdown (if not already attached)
        if (patientSelect && !patientSelect.onchange) {
            patientSelect.onchange = async function() {
                var patientId = this.value;
                if (patientId) await filterDoctorsByPatient(patientId);
            };
        }

        openModal('modal-appt');
    } catch(e) {
        showToast('Error loading appointment: ' + e.message, 'error');
        console.error(e);
    }
}




// Helper: filter doctors by patient's department
async function filterDoctorsByPatient(patientId) {
    if (!patientId) return;
    try {
        var patient = await apiCall(`patients.php?id=${patientId}`);
        var department = patient.department;
        var allDoctors = await apiCall('doctors.php');
        var filtered = allDoctors.filter(d => d.specialization === department);
        var doctorSelect = document.getElementById('a-doctor');
        if (doctorSelect) {
            doctorSelect.innerHTML = filtered.map(d => `<option value="${d.id}">Dr. ${d.first_name} ${d.last_name} - ${d.specialization}</option>`).join('');
            if (filtered.length === 0) doctorSelect.innerHTML = '<option value="">No doctors in this department</option>';
        }
    } catch(e) { console.error(e); }
}

// ========== Patient Modal Submit (Add or Update) ==========
async function submitPatientForm() {
    var fname = document.getElementById('p-fname').value.trim();
    if (!fname) { showToast('First name required', 'error'); return; }

    var data = {
        first_name:  fname,
        last_name:   document.getElementById('p-lname').value,
        age:         document.getElementById('p-age').value,
        gender:      document.getElementById('p-gender').value,
        blood_group: document.getElementById('p-blood').value,
        department:  document.getElementById('p-dept').value,
        phone:       document.getElementById('p-phone').value,
        address:     document.getElementById('p-addr').value,
        doctor_id:   document.getElementById('p-doctor').value || null,
    };

    showLoader();
    try {
        if (editPatientId) {
            await apiCall(`patients.php?id=${editPatientId}`, 'PUT', data);
            showToast('Patient updated successfully!', 'success');
            editPatientId = null;
        } else {
            var res = await apiCall('patients.php', 'POST', data);
            showToast('Patient registered! ID: ' + res.patient_id, 'success');
        }
        closeModal('modal-patient');
        clearPatientForm();
        renderRPatients();
        renderRDash();
    } catch(e) { showToast('Failed: ' + e.message, 'error'); }
    finally { hideLoader(); }
}

function clearPatientForm() {
    ['p-fname','p-lname','p-age','p-phone','p-addr'].forEach(id => {
        if (document.getElementById(id)) document.getElementById(id).value = '';
    });
    if (document.getElementById('p-gender')) document.getElementById('p-gender').selectedIndex = 0;
    if (document.getElementById('p-blood')) document.getElementById('p-blood').selectedIndex = 0;
    if (document.getElementById('p-dept')) document.getElementById('p-dept').selectedIndex = 0;
    if (document.getElementById('p-doctor')) document.getElementById('p-doctor').innerHTML = '<option value="">-- Select Doctor --</option>';
}

// ========== Appointment Modal Submit (Add or Update) ==========
async function submitAppointmentForm() {
    var pid  = document.getElementById('a-patient').value;
    var did  = document.getElementById('a-doctor').value;
    var date = document.getElementById('a-date').value;
    var time = document.getElementById('a-time').value;
    if (!pid||!did||!date||!time) { showToast('All required fields', 'error'); return; }

    var data = {
        patient_id: parseInt(pid),
        doctor_id:  parseInt(did),
        appt_date:  date,
        appt_time:  time,
        visit_type: document.getElementById('a-type').value,
        notes:      document.getElementById('a-notes').value,
    };

    showLoader();
    try {
        if (editApptId) {
            await apiCall(`appointments.php?id=${editApptId}`, 'PUT', data);
            showToast('Appointment updated!', 'success');
            editApptId = null;
        } else {
            var res = await apiCall('appointments.php', 'POST', data);
            showToast('Appointment booked! ID: ' + res.appt_id, 'success');
        }
        closeModal('modal-appt');
        clearAppointmentForm();
        renderRAppts();
        renderRDash();
    } catch(e) { showToast('Failed: ' + e.message, 'error'); }
    finally { hideLoader(); }
}

function clearAppointmentForm() {
    document.getElementById('a-date').value = '';
    document.getElementById('a-time').value = '';
    document.getElementById('a-notes').value = '';
    document.getElementById('a-type').selectedIndex = 0;
}

// ========== Open Modals (with reset) ==========
async function openPatientModal() {
    editPatientId = null;
    var titleEl = document.getElementById('modal-title-patient');
    if (titleEl) titleEl.innerText = 'Register New Patient';
    clearPatientForm();
    try {
        var docs = await apiCall('doctors.php');
        var doctorSelect = document.getElementById('p-doctor');
        if (doctorSelect) {
            doctorSelect.innerHTML = '<option value="">-- Select Doctor --</option>' +
                docs.map(d => `<option value="${d.id}">Dr. ${d.first_name} ${d.last_name} (${d.specialization})</option>`).join('');
        }
    } catch(e) {}
    openModal('modal-patient');
}

async function openApptModal() {
    editApptId = null;
    var titleEl = document.getElementById('modal-title-appt');
    if (titleEl) titleEl.innerText = 'Book Appointment';
    try {
        var pts = await apiCall('patients.php');
        var patientSelect = document.getElementById('a-patient');
        if (patientSelect) {
            patientSelect.innerHTML = pts.map(p => `<option value="${p.id}">${p.first_name} ${p.last_name}</option>`).join('');
        }
        document.getElementById('a-date').value = new Date().toISOString().split('T')[0];
        document.getElementById('a-time').value = '';
        document.getElementById('a-notes').value = '';
        document.getElementById('a-type').selectedIndex = 0;
        var allDoctors = await apiCall('doctors.php');
        var doctorSelect = document.getElementById('a-doctor');
        if (doctorSelect) {
            doctorSelect.innerHTML = allDoctors.map(d => `<option value="${d.id}">Dr. ${d.first_name} ${d.last_name} - ${d.specialization}</option>`).join('');
        }
        if (patientSelect) {
            patientSelect.onchange = async function() {
                var patientId = this.value;
                if (patientId) await filterDoctorsByPatient(patientId);
            };
        }
    } catch(e) {}
    openModal('modal-appt');
}

function showReceipt(billId, payInfo) {
    var sel     = document.getElementById('b-patient');
    var patient = sel ? sel.options[sel.selectedIndex].text : '';
    var total   = document.getElementById('bill-total').textContent;
    var consult = document.getElementById('b-consult').value  || 0;
    var med     = document.getElementById('b-medicine').value || 0;
    var lab     = document.getElementById('b-lab').value      || 0;
    var room    = document.getElementById('b-room').value     || 0;
    var gst     = document.getElementById('bill-gst').textContent;
    var date    = new Date().toLocaleString('en-IN');

    var win = window.open('', '_blank', 'width=500,height=700');
    win.document.write('<!DOCTYPE html><html><head><title>Receipt - '+billId+'</title>' +
        '<style>' +
        'body{font-family:Arial,sans-serif;padding:30px;max-width:380px;margin:0 auto;}' +
        '.header{text-align:center;border-bottom:2px solid #333;padding-bottom:15px;margin-bottom:20px;}' +
        '.header h2{margin:0;font-size:22px;}' +
        '.header p{margin:4px 0;font-size:12px;color:#666;}' +
        '.row{display:flex;justify-content:space-between;padding:7px 0;font-size:13px;border-bottom:1px dashed #eee;}' +
        '.total{font-size:16px;font-weight:bold;padding:12px 0;border-top:2px solid #333;margin-top:8px;display:flex;justify-content:space-between;}' +
        '.paid{text-align:center;background:#ECFDF5;color:#059669;padding:12px;border-radius:8px;font-weight:bold;margin-top:15px;font-size:15px;}' +
        '.footer{text-align:center;margin-top:20px;font-size:11px;color:#999;}' +
        '.print-btn, .pdf-btn{width:48%;padding:10px;margin-top:16px;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:500;}' +
        '.print-btn{background:#2563EB;color:white;}' +
        '.pdf-btn{background:#059669;color:white;}' +
        '.button-group{display:flex;gap:10px;justify-content:center;}' +
        '@media print{.print-btn, .pdf-btn{display:none;}}' +
        '</style>' +
        '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"><\/script>' +
        '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"><\/script>' +
        '</head><body>' +
        '<div id="receipt-content">' +
        '<div class="header"><h2>🏥 MediCare HMS</h2><p>Hospital Management System</p><p>'+date+'</p></div>' +
        '<div class="row"><span>Bill ID</span><span><b>'+billId+'</b></span></div>' +
        '<div class="row"><span>Patient</span><span>'+patient+'</span></div>' +
        '<div class="row"><span>Consultation</span><span>Rs. '+consult+'</span></div>' +
        '<div class="row"><span>Medicine</span><span>Rs. '+med+'</span></div>' +
        '<div class="row"><span>Lab / Test</span><span>Rs. '+lab+'</span></div>' +
        '<div class="row"><span>Room Charges</span><span>Rs. '+room+'</span></div>' +
        '<div class="row"><span>GST (5%)</span><span>'+gst+'</span></div>' +
        '<div class="total"><span>Total Paid</span><span>'+total+'</span></div>' +
        '<div class="paid">✅ PAYMENT RECEIVED '+payInfo+'</div>' +
        '<div class="footer"><p>Thank you for choosing MediCare!</p><p>Get well soon 🙏</p></div>' +
        '</div>' +
        '<div class="button-group">' +
        '<button class="print-btn" onclick="window.print()">🖨️ Print Receipt</button>' +
        '<button class="pdf-btn" onclick="downloadReceiptAsPDF()">📄 Download PDF</button>' +
        '</div>' +
        '<script>' +
        'function downloadReceiptAsPDF() {' +
        '   var element = document.getElementById("receipt-content");' +
        '   html2canvas(element, { scale: 2 }).then(canvas => {' +
        '       var imgData = canvas.toDataURL("image/png");' +
        '       var { jsPDF } = window.jspdf;' +
        '       var pdf = new jsPDF("p", "mm", "a4");' +
        '       var imgWidth = 190;' +
        '       var pageHeight = 297;' +
        '       var imgHeight = (canvas.height * imgWidth) / canvas.width;' +
        '       var position = 0;' +
        '       pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);' +
        '       pdf.save("MediCare_Receipt_'+billId+'.pdf");' +
        '   }).catch(err => { alert("PDF error: " + err); });' +
        '}' +
        '<\/script>' +
        '</body></html>');
    win.document.close();
}


// ========== Billing Submit ==========

// ========== BILLING SUBMIT FOR RECEPTIONIST ==========
async function submitSaveBill() {
    console.log('✅ Receptionist submitSaveBill called');
    
    const pid = document.getElementById('b-patient')?.value;
    if (!pid) { 
        showToast('Please select a patient', 'error'); 
        return; 
    }

    const consult = parseFloat(document.getElementById('b-consult')?.value) || 0;
    const medicine = parseFloat(document.getElementById('b-medicine')?.value) || 0;
    const lab = parseFloat(document.getElementById('b-lab')?.value) || 0;
    const room = parseFloat(document.getElementById('b-room')?.value) || 0;
    
    const subtotal = consult + medicine + lab + room;
    const gst = subtotal * 0.05;
    const total = subtotal + gst;
    
    if (total <= 0) { 
        showToast('Please enter valid amounts', 'error'); 
        return; 
    }
    
    // Payment method validation
    if (selectedPayment === 'cash') {
        const received = parseFloat(document.getElementById('cash-received')?.value) || 0;
        if (received < total) {
            showToast(`Insufficient amount! Need ₹${total.toLocaleString('en-IN')}`, 'error');
            return;
        }
    } 
    else if (selectedPayment === 'upi') {
        const upiId = document.getElementById('upi-id')?.value;
        if (!upiId) {
            showToast('Please enter UPI ID', 'error');
            return;
        }
    } 
    else if (selectedPayment === 'card') {
        const cardLast4 = document.getElementById('card-last4')?.value;
        const cardAuth = document.getElementById('card-auth')?.value;
        if (!cardLast4 || cardLast4.length < 4) {
            showToast('Please enter last 4 digits of card', 'error');
            return;
        }
        if (!cardAuth) {
            showToast('Please enter authorization code', 'error');
            return;
        }
    }

    showLoader();
    try {
        const result = await apiCall('billing.php', 'POST', {
            patient_id: parseInt(pid),
            consult_fee: consult,
            medicine_cost: medicine,
            lab_fee: lab,
            room_charges: room,
            status: 'paid',
            payment_method: selectedPayment
        });
        
        console.log('Bill created:', result);
        showToast(`✅ Payment successful! Bill ID: ${result.bill_id}`, 'success');
        
        // Show receipt
        showReceipt(result.bill_id, ` (Payment: ${selectedPayment.toUpperCase()})`);
        
        // Close modal
        closeModal('modal-bill');
        
        // Reset form
        ['b-consult', 'b-medicine', 'b-lab', 'b-room'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        updateBillPreview();
        
        // Refresh billing table if visible
        if (document.getElementById('rbill-tbody')) {
            await renderRBilling();
        }
        if (document.getElementById('tab-r-dash')?.classList?.contains('active')) {
            await renderRDash();
        }
        
    } catch(e) {
        console.error('Bill error:', e);
        showToast('Failed: ' + e.message, 'error');
    } finally {
        hideLoader();
    }
}




// Separate function to save bill after successful payment
async function saveBillAfterPayment(patientId, amount, paymentId) {
    try {
        const res = await apiCall('billing.php', 'POST', {
            patient_id: parseInt(patientId),
            consult_fee: parseFloat(document.getElementById('b-consult').value) || 0,
            medicine_cost: parseFloat(document.getElementById('b-medicine').value) || 0,
            lab_fee: parseFloat(document.getElementById('b-lab').value) || 0,
            room_charges: parseFloat(document.getElementById('b-room').value) || 0,
            status: 'paid',
            payment_id: paymentId,
            razorpay_order_id: null // optional, you can store
        });
        showToast('Payment successful! Bill ID: ' + res.bill_id, 'success');
        showReceipt(res.bill_id, ' (Razorpay)');
        closeModal('modal-bill');
        // Reset form
        ['b-consult','b-medicine','b-lab','b-room'].forEach(id => {
            if(document.getElementById(id)) document.getElementById(id).value = '';
        });
        updateBillPreview();
        if(document.getElementById('bill-tbody')) loadBills();
        if(typeof renderAdminDash === 'function') renderAdminDash();
    } catch(e) {
        showToast('Bill save failed: ' + e.message, 'error');
    }
}


// Listen for payment success message from popup window
window.addEventListener('message', async (event) => {
    if (event.data.type === 'PAYMENT_SUCCESS') {
        const { txnId, amount, patientId } = event.data;
        console.log('Payment success received:', txnId, amount, patientId);

        // Now save the bill using the current form data
        const consult = parseFloat(document.getElementById('b-consult').value) || 0;
        const medicine = parseFloat(document.getElementById('b-medicine').value) || 0;
        const lab = parseFloat(document.getElementById('b-lab').value) || 0;
        const room = parseFloat(document.getElementById('b-room').value) || 0;

        showLoader();
        try {
            const res = await apiCall('billing.php', 'POST', {
                patient_id: parseInt(patientId),
                consult_fee: consult,
                medicine_cost: medicine,
                lab_fee: lab,
                room_charges: room,
                status: 'paid',
                payment_id: txnId,
                payment_mode: 'PayU'
            });
            showToast('Payment successful! Bill ID: ' + res.bill_id, 'success');
            showReceipt(res.bill_id, ' (PayU)');
            closeModal('modal-bill');
            // Reset form
            ['b-consult','b-medicine','b-lab','b-room'].forEach(id => {
                if(document.getElementById(id)) document.getElementById(id).value = '';
            });
            updateBillPreview();
            if(document.getElementById('bill-tbody')) loadBills();
            if(typeof renderAdminDash === 'function') renderAdminDash();
            if(typeof renderRDash === 'function') renderRDash();
        } catch(e) {
            showToast('Bill save failed: ' + e.message, 'error');
        } finally {
            hideLoader();
        }
    }
});

window.addEventListener('message', async (event) => {
    if (event.data.type === 'PAYMENT_SUCCESS') {
        const { txnId, amount, patientId } = event.data;
        const consult = parseFloat(document.getElementById('b-consult').value) || 0;
        const medicine = parseFloat(document.getElementById('b-medicine').value) || 0;
        const lab = parseFloat(document.getElementById('b-lab').value) || 0;
        const room = parseFloat(document.getElementById('b-room').value) || 0;

        showLoader();
        try {
            const res = await apiCall('billing.php', 'POST', {
                patient_id: parseInt(patientId),
                consult_fee: consult,
                medicine_cost: medicine,
                lab_fee: lab,
                room_charges: room,
                status: 'paid',
                payment_id: txnId,
                payment_mode: 'PayU'
            });
            showToast('Payment successful! Bill ID: ' + res.bill_id, 'success');
            showReceipt(res.bill_id, ' (PayU)');
            closeModal('modal-bill');
            // Reset form
            ['b-consult','b-medicine','b-lab','b-room'].forEach(id => {
                if(document.getElementById(id)) document.getElementById(id).value = '';
            });
            updateBillPreview();
            if(document.getElementById('bill-tbody')) loadBills();
            if(typeof renderAdminDash === 'function') renderAdminDash();
            if(typeof renderRDash === 'function') renderRDash();
        } catch(e) {
            showToast('Bill save failed: ' + e.message, 'error');
        } finally {
            hideLoader();
        }
    }
});


async function editPatient(id) {
    try {
        var pts = await apiCall('patients.php');
        var p = pts.find(x => x.id == id);
        if (!p) return;

        editPatientId = id;
        document.getElementById('modal-title-patient').innerText = 'Edit Patient';
        
        document.getElementById('p-fname').value = p.first_name;
        document.getElementById('p-lname').value = p.last_name;
        document.getElementById('p-age').value = p.age;
        document.getElementById('p-gender').value = p.gender;
        document.getElementById('p-blood').value = p.blood_group;
        document.getElementById('p-dept').value = p.department;
        document.getElementById('p-phone').value = p.phone;
        document.getElementById('p-addr').value = p.address;
        
        var docs = await apiCall('doctors.php');
        var doctorSelect = document.getElementById('p-doctor');
        doctorSelect.innerHTML = '<option value="">-- Select Doctor --</option>' +
            docs.map(d => `<option value="${d.id}" ${p.doctor_id == d.id ? 'selected' : ''}>Dr. ${d.first_name} ${d.last_name}</option>`).join('');
        
        openModal('modal-patient');
    } catch(e) { showToast('Error: ' + e.message, 'error'); }
}


// ========== OPEN BILL MODAL FOR RECEPTIONIST ==========
async function openBillModal() {
    console.log('✅ Receptionist openBillModal called');
    
    try {
        const patients = await apiCall('patients.php');
        const patientSelect = document.getElementById('b-patient');
        if (patientSelect) {
            patientSelect.innerHTML = patients.map(p => 
                `<option value="${p.id}">${p.first_name} ${p.last_name} (${p.patient_id})</option>`
            ).join('');
        }
        
        // Reset form
        ['b-consult', 'b-medicine', 'b-lab', 'b-room'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        
        // Reset payment method to Cash (default)
        selectedPayment = 'cash';
        
        // Update active class on payment methods
        const cashMethod = document.querySelector('.pay-method');
        if (cashMethod) {
            document.querySelectorAll('.pay-method').forEach(btn => btn.classList.remove('active'));
            cashMethod.classList.add('active');
        }
        
        // Show cash section, hide others
        const cashSection = document.getElementById('pay-cash-section');
        const upiSection = document.getElementById('pay-upi-section');
        const cardSection = document.getElementById('pay-card-section');
        
        if (cashSection) cashSection.style.display = 'block';
        if (upiSection) upiSection.style.display = 'none';
        if (cardSection) cardSection.style.display = 'none';
        
        // Reset cash fields
        const cashReceived = document.getElementById('cash-received');
        const cashChange = document.getElementById('cash-change');
        if (cashReceived) cashReceived.value = '';
        if (cashChange) cashChange.value = '';
        
        updateBillPreview();
        openModal('modal-bill');
        
    } catch(e) {
        console.error('Error loading bill modal:', e);
        showToast('Error loading patients: ' + e.message, 'error');
    }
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


// ========== PAYMENT METHOD FUNCTIONS FOR RECEPTIONIST ==========
let selectedPayment = 'cash';

function selectPayment(method, el) {
    selectedPayment = method;
    
    // Remove active class from all payment methods
    document.querySelectorAll('.pay-method').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Add active class to selected
    if (el) el.classList.add('active');
    
    // Hide all payment sections first
    const cashSection = document.getElementById('pay-cash-section');
    const upiSection = document.getElementById('pay-upi-section');
    const cardSection = document.getElementById('pay-card-section');
    
    if (cashSection) cashSection.style.display = 'none';
    if (upiSection) upiSection.style.display = 'none';
    if (cardSection) cardSection.style.display = 'none';
    
    // Show selected payment section
    if (method === 'cash') {
        if (cashSection) cashSection.style.display = 'block';
        // Reset cash fields
        const cashReceived = document.getElementById('cash-received');
        const cashChange = document.getElementById('cash-change');
        if (cashReceived) cashReceived.value = '';
        if (cashChange) cashChange.value = '';
    } 
    else if (method === 'upi') {
        if (upiSection) upiSection.style.display = 'block';
        // Update UPI amount display
        const totalEl = document.getElementById('bill-total');
        const upiAmountEl = document.getElementById('upi-amount-display');
        if (totalEl && upiAmountEl) {
            upiAmountEl.textContent = 'Amount: ' + totalEl.textContent;
        }
    } 
    else if (method === 'card') {
        if (cardSection) cardSection.style.display = 'block';
        // Reset card fields
        const cardLast4 = document.getElementById('card-last4');
        const cardName = document.getElementById('card-name');
        const cardAuth = document.getElementById('card-auth');
        if (cardLast4) cardLast4.value = '';
        if (cardName) cardName.value = '';
        if (cardAuth) cardAuth.value = '';
        // Reset radio buttons
        const debitRadio = document.querySelector('input[name="card-type"][value="debit"]');
        if (debitRadio) debitRadio.checked = true;
    }
}

function calcChange() {
    const totalText = document.getElementById('bill-total')?.textContent || '₹0';
    const total = parseFloat(totalText.replace(/[^0-9.-]+/g, '')) || 0;
    const received = parseFloat(document.getElementById('cash-received')?.value) || 0;
    const change = received - total;
    
    const changeEl = document.getElementById('cash-change');
    if (changeEl) {
        if (change >= 0) {
            changeEl.value = '₹' + change.toFixed(0);
            changeEl.style.color = 'var(--green)';
        } else {
            changeEl.value = '₹' + Math.abs(change).toFixed(0) + ' pending';
            changeEl.style.color = 'var(--red)';
        }
    }
}

// Update bill preview when inputs change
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
    
    // Update UPI amount display if UPI section is visible
    const upiSection = document.getElementById('pay-upi-section');
    if (upiSection && upiSection.style.display === 'block') {
        const upiAmountEl = document.getElementById('upi-amount-display');
        if (upiAmountEl) upiAmountEl.textContent = 'Amount: ₹' + total.toLocaleString('en-IN');
    }
}

// Add event listeners for bill preview
document.addEventListener('input', function(e) {
    if (['b-consult', 'b-medicine', 'b-lab', 'b-room'].includes(e.target.id)) {
        updateBillPreview();
    }
});
// Make payment functions global
window.selectPayment = selectPayment;
window.calcChange = calcChange;
window.updateBillPreview = updateBillPreview;