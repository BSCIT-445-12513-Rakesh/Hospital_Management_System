var MY_DOC_ID = null;
var editRxId = null;   // For editing prescription

async function loadDoctorApp() {
    buildNav([
        { id:'tab-d-dash',     label:'Dashboard'     },
        { id:'tab-d-patients', label:'My Patients'   },
        { id:'tab-d-appts',    label:'Appointments'  },
        { id:'tab-d-rx',       label:'Prescriptions' },
    ]);
    document.getElementById('main-content').innerHTML =
        '<div class="section active" id="tab-d-dash"></div>' +
        '<div class="section" id="tab-d-patients"></div>' +
        '<div class="section" id="tab-d-appts"></div>' +
        '<div class="section" id="tab-d-rx"></div>';
    TAB_LOADERS = {
        'tab-d-dash':     renderDDash,
        'tab-d-patients': renderDPatients,
        'tab-d-appts':    renderDAppts,
        'tab-d-rx':       renderDRx,
    };
    // Auth se already doctor info aa gayi
    if (window._myDoctorInfo && window._myDoctorInfo.db_id) {
        MY_DOC_ID = window._myDoctorInfo.db_id;
    } else {
        // Fallback — naam se dhundho
        try {
            var docs = await apiCall('doctors.php');
            var me   = docs.find(function(d){ return currentUser.name.includes(d.last_name); });
            if (me) {
                MY_DOC_ID = me.id;
                window._myDoctorInfo = { db_id: me.id, specialization: me.specialization };
            }
        } catch(e) {}
    }
    renderDDash();
}

async function renderDDash() {
    var el = document.getElementById('tab-d-dash');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header"><h1>Good Morning, '+(currentUser?currentUser.name:'Doctor')+'</h1><p>'+new Date().toDateString()+'</p></div>' +
        '<div class="stats-grid stats-grid-4" id="d-stats"><div class="stat-card"><div class="s-label">Loading...</div></div></div>' +
        '<div class="grid-2" style="margin-top:16px">' +
        '<div class="card"><div class="card-title">Today Schedule</div><div id="d-schedule">Loading...</div></div>' +
        '<div class="card"><div class="card-title">Actions</div>' +
        '<button class="btn btn-primary" style="margin-top:4px" onclick="openRxModal()">+ Write Prescription</button>' +
        '</div></div>';
    showLoader();
    try {
        var today = new Date().toISOString().split('T')[0];
        var allPts = await apiCall('patients.php');
        // Bug Fix 4: Fetch all today's appointments and filter by doctor_id
        var allTodayAppts = await apiCall('appointments.php?date='+today);
        var appts = allTodayAppts.filter(function(a) {
            if (!MY_DOC_ID) return true;
            if (a.doctor_id == MY_DOC_ID) return true;
            if (currentUser && a.doctor_name && a.doctor_name.toLowerCase().includes(
                currentUser.name.split(' ').pop().toLowerCase()
            )) return true;
            return false;
        });
        var rxs    = await apiCall('prescriptions.php'+(MY_DOC_ID?'?doctor_id='+MY_DOC_ID:''));
        var myPts = allPts.filter(function(p) {
            if (!MY_DOC_ID) return true;
            if (p.doctor_id == MY_DOC_ID) return true;
            if (window._myDoctorInfo && window._myDoctorInfo.specialization) {
                return p.department && p.department.toLowerCase() === window._myDoctorInfo.specialization.toLowerCase();
            }
            return false;
        });
        var critical = myPts.filter(function(p){ return p.status==='critical'; }).length;
        document.getElementById('d-stats').innerHTML =
            statCard('My Patients',      myPts.length,  'Under your care', '',             '#059669') +
            statCard("Today's Appts",    appts.length,  'Scheduled',       '',             '#2563EB') +
            statCard('Prescriptions',    rxs.length,    'Written by you',  '',             '#7C3AED') +
            statCard('Critical',         critical,      'Need attention',  critical>0?'down':'', '#DC2626');
        document.getElementById('d-schedule').innerHTML = appts.length ? appts.map(function(a){
            var dot = {done:'#059669',waiting:'#D97706',emergency:'#DC2626',scheduled:'#0891B2'}[a.status]||'#ccc';
            return '<div class="appt-row">' +
                '<div class="appt-time-col">'+(a.appt_time||'').slice(0,5)+'</div>' +
                '<div class="appt-dot" style="background:'+dot+'"></div>' +
                '<div class="appt-info"><div class="name">'+a.patient_name+'</div><div class="sub">'+a.visit_type+' - '+a.notes+'</div></div>' +
                statusBadge(a.status) +
                (a.status === 'scheduled' ?
                    ' <button class="btn btn-sm" style="color:#0891B2;background:#ECFEFF;border-color:transparent;margin-left:6px" onclick="updateApptStatus('+a.id+',\'waiting\')">▶ Start</button>'
                : a.status === 'waiting' ?
                    ' <button class="btn btn-sm" style="color:#059669;background:#ECFDF5;border-color:transparent;margin-left:6px" onclick="updateApptStatus('+a.id+',\'done\')">✅ Done</button>'
                : '') +
                '</div>';
        }).join('') : '<p style="color:var(--muted);padding:12px 0">No appointments today.</p>';
    } catch(e) {
        document.getElementById('d-stats').innerHTML = '<div style="color:var(--red);grid-column:1/-1;padding:20px">Error: '+e.message+'</div>';
    } finally { hideLoader(); }
}

async function renderDPatients() {
    var el = document.getElementById('tab-d-patients');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header-row"><div><h1>My Patients</h1></div>' +
        '<button class="btn btn-primary" onclick="openRxModal()">+ Write Prescription</button></div>' +
        '<div class="card"><div class="table-wrap">  <table>  <thead>  <tr>' +
        '<th>ID</th><th>Patient</th><th>Age</th><th>Dept</th><th>Blood</th><th>Status</th><th>Action</th>' +
        '</tr>  </thead><tbody id="dpt-tbody">  <tr><td colspan="7" style="text-align:center;padding:20px;color:var(--muted)">Loading...</td></tr>  </tbody>  </table>  </div></div>';
    showLoader();
    try {
        var all = await apiCall('patients.php');
        var pts = all.filter(function(p) {
            if (!MY_DOC_ID) return true;
            // Apne assigned patients
            if (p.doctor_id == MY_DOC_ID) return true;
            // Apne department ke patients
            if (window._myDoctorInfo && window._myDoctorInfo.specialization) {
                return p.department && p.department.toLowerCase() === window._myDoctorInfo.specialization.toLowerCase();
            }
            return false;
        });
        document.getElementById('dpt-tbody').innerHTML = pts.map(function(p){
            return '<tr>' +
                '<td>'+p.patient_id+'</td>' +
                '<td><b>'+p.first_name+' '+p.last_name+'</b><br><small style="color:var(--muted)">'+p.phone+'</small></td>' +
                '<td>'+p.age+'</td><td>'+p.department+'</td><td>'+p.blood_group+'</td>' +
                '<td>'+statusBadge(p.status)+'</td>' +
                '<td><button class="btn btn-sm btn-primary" onclick="openRxModal('+p.id+')">Write Rx</button></td>' +
                '</tr>';
        }).join('');
    } catch(e) {
        document.getElementById('dpt-tbody').innerHTML = '<tr><td colspan="7" style="color:var(--red);padding:20px">Error: '+e.message+'</td></tr>';
    } finally { hideLoader(); }
}

async function renderDAppts() {
    var el = document.getElementById('tab-d-appts');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header"><h1>My Appointments</h1></div>' +
        '<div class="card"><div class="table-wrap">  <table>  <thead>  <tr>' +
        '<th>ID</th><th>Patient</th><th>Date</th><th>Time</th><th>Type</th><th>Notes</th><th>Status</th>' +
        '</tr>  </thead><tbody id="dappt-tbody">  <tr><td colspan="7" style="text-align:center;padding:20px;color:var(--muted)">Loading...</td></tr>  </tbody>  </table>  </div></div>';
    showLoader();
    try {
        // Bug Fix 4: Fetch all appointments and filter by doctor_id OR doctor_id from doctor info
        var allAppts = await apiCall('appointments.php');
        var appts = allAppts.filter(function(a) {
            if (!MY_DOC_ID) return true;
            if (a.doctor_id == MY_DOC_ID) return true;
            // Also match by doctor_name if doctor_id didn't link properly
            if (currentUser && a.doctor_name && a.doctor_name.toLowerCase().includes(
                currentUser.name.split(' ').pop().toLowerCase()
            )) return true;
            return false;
        });
        document.getElementById('dappt-tbody').innerHTML = appts.map(function(a){
            return '<tr>' +
                '<td>'+a.appt_id+'</td><td><b>'+a.patient_name+'</b></td>' +
                '<td>'+a.appt_date+'</td><td>'+(a.appt_time||'').slice(0,5)+'</td>' +
                '<td>'+a.visit_type+'</td><td style="color:var(--muted)">'+a.notes+'</td>' +
                '<td>'+statusBadge(a.status)+'</td>' +
                '<td>' +
                (a.status === 'scheduled' ?
                    '<button class="btn btn-sm" style="color:#0891B2;background:#ECFEFF;border-color:transparent" onclick="updateApptStatus('+a.id+',\'waiting\')">▶ Start</button>'
                : a.status === 'waiting' ?
                    '<button class="btn btn-sm" style="color:#059669;background:#ECFDF5;border-color:transparent" onclick="updateApptStatus('+a.id+',\'done\')">✅ Done</button>'
                : a.status === 'done' ?
                    '<span style="color:#059669;font-size:12px">✅ Completed</span>'
                : '') +
                '</td>' +
                '</tr>';
        }).join('');
    } catch(e) {
        document.getElementById('dappt-tbody').innerHTML = '<tr><td colspan="7" style="color:var(--red);padding:20px">Error: '+e.message+'</td></tr>';
    } finally { hideLoader(); }
}

async function renderDRx() {
    var el = document.getElementById('tab-d-rx');
    if (!el) return;
    el.innerHTML =
        '<div class="page-header-row"><div><h1>Prescriptions</h1></div>' +
        '<button class="btn btn-primary" onclick="openRxModal()">+ New Prescription</button></div>' +
        '<div id="drx-list"><div style="text-align:center;padding:40px;color:var(--muted)">Loading...</div></div>';
    showLoader();
    try {
        var rxs = await apiCall('prescriptions.php'+(MY_DOC_ID?'?doctor_id='+MY_DOC_ID:''));
        document.getElementById('drx-list').innerHTML = rxs.length ? rxs.map(function(rx){
            var meds = (rx.medicines_array||[]).map(function(m){ return '<div style="font-size:13px;padding:3px 0">- '+m+'</div>'; }).join('');
            return '<div class="card" style="margin-bottom:14px">' +
                '<div style="display:flex;justify-content:space-between;margin-bottom:10px">' +
                '<div><b style="font-size:15px">'+rx.patient_name+'</b>' +
                '<span class="badge badge-purple" style="margin-left:8px">'+rx.rx_id+'</span>' +
                '<div style="font-size:12px;color:var(--muted);margin-top:3px">'+rx.diagnosis+' - '+(rx.created_at||'').split(' ')[0]+'</div></div>' +
                '<div><button class="btn btn-sm" style="color:#2563EB;background:#EFF6FF" onclick="editPrescription('+rx.id+')">✏️ Edit</button></div>' +
                '</div>' +
                '<div style="background:var(--bg);border-radius:8px;padding:10px;margin-bottom:8px">'+meds+'</div>' +
                '<div style="font-size:12px;color:var(--muted)">Notes: '+rx.notes+'</div></div>';
        }).join('') : '<div class="card"><p style="color:var(--muted)">No prescriptions yet.</p></div>';
    } catch(e) {
        document.getElementById('drx-list').innerHTML = '<div style="color:var(--red);padding:20px">Error: '+e.message+'</div>';
    } finally { hideLoader(); }
}

// ========== PRESCRIPTION EDIT FUNCTIONS ==========

async function editPrescription(id) {
    try {
        var rxs = await apiCall('prescriptions.php');
        var rx = rxs.find(r => r.id == id);
        if (!rx) return;

        editRxId = id;
        document.getElementById('modal-title-rx').innerText = 'Edit Prescription';
        document.getElementById('edit-rx-id').value = id;

        // Populate patient dropdown
        var pts = await apiCall('patients.php');
        var patientSelect = document.getElementById('rx-patient');
        patientSelect.innerHTML = pts.map(p => `<option value="${p.id}" ${rx.patient_id == p.id ? 'selected' : ''}>${p.first_name} ${p.last_name} (${p.patient_id})</option>`).join('');
        document.getElementById('rx-diagnosis').value = rx.diagnosis;
        document.getElementById('rx-notes').value = rx.notes;

        // Populate medicines rows
        var medicines = rx.medicines_array || [];
        var container = document.getElementById('rx-items');
        container.innerHTML = '';
        medicines.forEach(med => {
            addRxRowWithText(med);
        });
        if (medicines.length === 0) addRxRow();

        openModal('modal-rx');
    } catch(e) { showToast('Error loading prescription: ' + e.message, 'error'); }
}

function addRxRowWithText(fullText) {
    var parts = fullText.split(' - ');
    var medName = parts[0] || '';
    var dosage = parts[1] || '';
    var duration = parts[2] || '';
    var d = document.createElement('div');
    d.className = 'rx-item';
    d.innerHTML = `
        <input class="input" placeholder="Medicine name" value="${escapeHtml(medName)}" style="flex:2">
        <input class="input" placeholder="Dosage" value="${escapeHtml(dosage)}" style="flex:1">
        <input class="input" placeholder="Duration" value="${escapeHtml(duration)}" style="flex:1">
        <button class="rx-remove" onclick="this.parentElement.remove()">x</button>
    `;
    document.getElementById('rx-items').appendChild(d);
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

async function openRxModal(patientId) {
    // Reset edit mode
    editRxId = null;
    document.getElementById('modal-title-rx').innerText = 'Write Prescription';
    document.getElementById('edit-rx-id').value = '';

    // Populate patient dropdown
    try {
        var pts = await apiCall('patients.php');
        document.getElementById('rx-patient').innerHTML = pts.map(function(p){
            return '<option value="'+p.id+'"'+(p.id==patientId?' selected':'')+'>'+p.first_name+' '+p.last_name+' ('+p.patient_id+')</option>';
        }).join('');
    } catch(e) {}
    // Reset medicines rows
    document.getElementById('rx-items').innerHTML = '<div class="rx-item"><input class="input" placeholder="Medicine name" style="flex:2"><input class="input" placeholder="Dosage" style="flex:1"><input class="input" placeholder="Duration" style="flex:1"><button class="rx-remove" onclick="this.parentElement.remove()">x</button></div>';
    document.getElementById('rx-diagnosis').value = '';
    document.getElementById('rx-notes').value = '';
    openModal('modal-rx');
}

async function submitSavePrescription() {
    var pid = document.getElementById('rx-patient').value;
    if (!pid) { showToast('Patient select karo', 'error'); return; }
    var meds = [];
    document.querySelectorAll('#rx-items .rx-item').forEach(function(row){
        var inputs = row.querySelectorAll('input');
        if (inputs[0] && inputs[0].value.trim()) {
            var entry = inputs[0].value.trim();
            if (inputs[1] && inputs[1].value) entry += ' - ' + inputs[1].value;
            if (inputs[2] && inputs[2].value) entry += ' - ' + inputs[2].value;
            meds.push(entry);
        }
    });
    if (!meds.length) { showToast('Medicine add karo', 'error'); return; }

    var data = {
        patient_id: parseInt(pid),
        doctor_id:  MY_DOC_ID || 1,
        diagnosis:  document.getElementById('rx-diagnosis').value,
        medicines:  meds,
        notes:      document.getElementById('rx-notes').value,
    };

    showLoader();
    try {
        var editId = document.getElementById('edit-rx-id').value;
        if (editId) {
            // Update existing prescription
            await apiCall(`prescriptions.php?id=${editId}`, 'PUT', data);
            showToast('Prescription updated!', 'success');
            document.getElementById('edit-rx-id').value = '';
            document.getElementById('modal-title-rx').innerText = 'Write Prescription';
        } else {
            // Add new prescription
            var res = await apiCall('prescriptions.php', 'POST', data);
            showToast('Prescription saved! ID: '+res.rx_id, 'success');
        }
        closeModal('modal-rx');
        resetPrescriptionForm();
        if (document.getElementById('drx-list')) renderDRx();
    } catch(e) { showToast('Failed: '+e.message, 'error'); }
    finally { hideLoader(); }
}

function resetPrescriptionForm() {
    document.getElementById('rx-items').innerHTML = '<div class="rx-item"><input class="input" placeholder="Medicine name" style="flex:2"><input class="input" placeholder="Dosage" style="flex:1"><input class="input" placeholder="Duration" style="flex:1"><button class="rx-remove" onclick="this.parentElement.remove()">x</button></div>';
    document.getElementById('rx-diagnosis').value = '';
    document.getElementById('rx-notes').value = '';
}

async function updateApptStatus(id, newStatus) {
    showLoader();
    try {
        await apiCall('appointments.php?id='+id, 'PUT', { status: newStatus });
        var msg = newStatus === 'waiting' ? 'Patient called in!' : 'Appointment marked as done!';
        showToast(msg, 'success');
        renderDDash();
        if (document.getElementById('dappt-tbody')) renderDAppts();
    } catch(e) { showToast('Failed: '+e.message, 'error'); }
    finally { hideLoader(); }
}