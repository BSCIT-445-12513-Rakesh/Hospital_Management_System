const BASE = 'http://localhost:3000/api/';

async function apiCall(endpoint, method, body) {
    method = method || 'GET';
    var opts = { method: method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    try {
        var res  = await fetch(BASE + endpoint, opts);
        var text = await res.text();
        if (!text) return {};
        var data = JSON.parse(text);
        if (!res.ok) throw new Error(data.error || 'Request failed');
        return data;
    } catch(err) {
        console.error('API Error:', endpoint, err.message);
        showToast('Error: ' + err.message, 'error');
        throw err;
    }
}

const API = {
    patients: {
        getAll: (search = '', status = '') => apiCall(`patients.php?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`),
        get: (id) => apiCall(`patients.php?id=${id}`),
        create: (data) => apiCall('patients.php', 'POST', data),
        update: (id, data) => apiCall(`patients.php?id=${id}`, 'PUT', data),
        delete: (id) => apiCall(`patients.php?id=${id}`, 'DELETE')
    },
    doctors: {
        getAll: () => apiCall('doctors.php'),
        get: (id) => apiCall(`doctors.php?id=${id}`),
        create: (data) => apiCall('doctors.php', 'POST', data),
        update: (id, data) => apiCall(`doctors.php?id=${id}`, 'PUT', data),
        delete: (id) => apiCall(`doctors.php?id=${id}`, 'DELETE')
    },
    appointments: {
        getAll: (date = '') => apiCall(`appointments.php${date ? '?date='+date : ''}`),
        get: (id) => apiCall(`appointments.php?id=${id}`),
        create: (data) => apiCall('appointments.php', 'POST', data),
        update: (id, data) => apiCall(`appointments.php?id=${id}`, 'PUT', data),
        delete: (id) => apiCall(`appointments.php?id=${id}`, 'DELETE')
    },
    billing: {
        getAll: () => apiCall('billing.php'),
        get: (id) => apiCall(`billing.php?id=${id}`),
        create: (data) => apiCall('billing.php', 'POST', data),
        update: (id, data) => apiCall(`billing.php?id=${id}`, 'PUT', data),
        delete: (id) => apiCall(`billing.php?id=${id}`, 'DELETE')
    },
    // ✅ YAHAN PE STATS ADD KARO
    stats: {
        getDashboardStats: () => apiCall('stats.php')
    }
};