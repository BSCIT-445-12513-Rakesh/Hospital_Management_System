var currentUser = null;

function selectRole(role, el) {
    document.querySelectorAll('.role-tab').forEach(function(t) {
        t.classList.remove('active');
    });
    el.classList.add('active');
    var u = { admin:'admin', receptionist:'recept', doctor:'doctor' };
    var p = { admin:'admin123', receptionist:'recept123', doctor:'doc123' };
    document.getElementById('login-user').value = u[role];
    document.getElementById('login-pass').value = p[role];
}

async function doLogin() {
    var username = document.getElementById('login-user').value.trim();
    var password = document.getElementById('login-pass').value.trim();
    var errEl    = document.getElementById('login-error');
    var btn      = document.getElementById('login-btn');

    if (!username || !password) {
        errEl.textContent = 'Username aur password daalo';
        errEl.style.display = 'block';
        return;
    }

    btn.textContent = 'Signing in...';
    btn.disabled = true;

    try {
        var res = await apiCall('auth.php?action=login', 'POST', {
            username: username,
            password: password
        });

        if (res.success) {
            currentUser = {
                name:  res.full_name,
                role:  res.role,
                color: res.role === 'admin' ? '#7C3AED' :
                       res.role === 'receptionist' ? '#0891B2' : '#059669'
            };

            errEl.style.display = 'none';

            document.getElementById('login-page').style.display = 'none';
            document.getElementById('app').classList.add('visible');

            var initials = res.full_name.split(' ')
                .map(function(w){ return w[0]; })
                .join('').slice(0,2).toUpperCase();

            document.getElementById('user-avatar').textContent       = initials;
            document.getElementById('user-avatar').style.background  = currentUser.color;
            document.getElementById('user-name-display').textContent = res.full_name;
            document.getElementById('user-role-display').textContent =
                res.role.charAt(0).toUpperCase() + res.role.slice(1);

            if (res.role === 'admin') {
                renderAdminApp();
            } else if (res.role === 'receptionist') {
                loadReceptionistApp();
            } else if (res.role === 'doctor') {
                window._myDoctorInfo = {
                    db_id:          res.doctor_db_id   || null,
                    specialization: res.specialization || null,
                    doctor_id:      res.doctor_id      || null,
                };
                loadDoctorApp();
            }

        } else {
            errEl.textContent = res.message || 'Invalid username ya password';
            errEl.style.display = 'block';
        }

    } catch(e) {
        errEl.textContent = 'Server error. XAMPP check karo.';
        errEl.style.display = 'block';
    } finally {
        btn.textContent = 'Sign In';
        btn.disabled = false;
    }
}

async function doLogout() {
    if (!confirm('Are you sure you want to logout?')) return;
    try {
        await apiCall('auth.php?action=logout', 'POST');
    } catch(e) {}
    currentUser = null;
    document.getElementById('app').classList.remove('visible');
    document.getElementById('login-page').style.display = 'flex';
    document.getElementById('login-pass').value = '';
}

document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        var lp = document.getElementById('login-page');
        if (lp && lp.style.display !== 'none') doLogin();
    }
});



// ========== FORGOT PASSWORD FLOW ==========
document.getElementById('forgotPasswordLink').addEventListener('click', function(e) {
    e.preventDefault();
    openModal('forgotModal');
    document.getElementById('forgotStep1Msg').innerHTML = '';
    document.getElementById('forgot_username').value = '';
});

// Step 1: Check username
document.getElementById('forgotStep1Btn').addEventListener('click', async function() {
    const username = document.getElementById('forgot_username').value.trim();
    if (!username) {
        document.getElementById('forgotStep1Msg').innerHTML = 'Username required';
        return;
    }
    showLoader();
    try {
        const res = await apiCall('check_user.php', 'POST', { username });
        if (res.success) {
            document.getElementById('email_username').value = username;
            closeModal('forgotModal');
            openModal('emailModal');
            document.getElementById('forgotStep2Msg').innerHTML = '';
            document.getElementById('forgot_email').value = '';
        } else {
            document.getElementById('forgotStep1Msg').innerHTML = res.message || 'Username not found';
        }
    } catch(e) {
        document.getElementById('forgotStep1Msg').innerHTML = 'Error: ' + e.message;
    } finally { hideLoader(); }
});

// Step 2: Send OTP
/*document.getElementById('sendOtpBtn').addEventListener('click', async function() {
    const username = document.getElementById('email_username').value;
    const email = document.getElementById('forgot_email').value.trim();
    if (!email) {
        document.getElementById('forgotStep2Msg').innerHTML = 'Email required';
        return;
    }
    showLoader();
    try {
        const res = await apiCall('forgot_password.php', 'POST', { username, email });
        if (res.success) {
            alert('OTP sent to your email! (Check spam folder)');
            document.getElementById('otp_username').value = username;
            closeModal('emailModal');
            openModal('otpModal');
            document.getElementById('otpMsg').innerHTML = '';
            document.getElementById('otp_code').value = '';
        } else {
            document.getElementById('forgotStep2Msg').innerHTML = res.error || 'Failed to send OTP';
        }
    } catch(e) {
        document.getElementById('forgotStep2Msg').innerHTML = 'Error: ' + e.message;
    } finally { hideLoader(); }
});*/

document.getElementById('sendOtpBtn').addEventListener('click', async function() {
    const username = document.getElementById('email_username').value;
    const email = document.getElementById('forgot_email').value.trim();
    if (!email) {
        document.getElementById('forgotStep2Msg').innerHTML = 'Email required';
        return;
    }
    showLoader();
    try {
        const res = await apiCall('forgot_password.php', 'POST', { username, email });
        if (res.success) {
            if (res.otp) {
                alert(`🔐 Your OTP is: ${res.otp} (Demo mode – no email sent)`);
            } else {
                alert('OTP sent to your email! (Check spam folder)');
            }
            document.getElementById('otp_username').value = username;
            closeModal('emailModal');
            openModal('otpModal');
            document.getElementById('otpMsg').innerHTML = '';
            document.getElementById('otp_code').value = '';
        } else {
            const errMsg = res.error || res.message || 'Failed to send OTP';
            document.getElementById('forgotStep2Msg').innerHTML = errMsg;
        }
    } catch(e) {
        document.getElementById('forgotStep2Msg').innerHTML = 'Error: ' + e.message;
    } finally {
        hideLoader();
    }
});



// Step 3: Verify OTP
document.getElementById('verifyOtpBtn').addEventListener('click', async function() {
    const username = document.getElementById('otp_username').value;
    const otp = document.getElementById('otp_code').value.trim();
    if (!otp) {
        document.getElementById('otpMsg').innerHTML = 'OTP required';
        return;
    }
    showLoader();
    try {
        const res = await apiCall('verify_otp.php', 'POST', { username, otp });
        if (res.success) {
            document.getElementById('reset_username').value = username;
            closeModal('otpModal');
            openModal('resetPasswordModal');
            document.getElementById('resetMsg').innerHTML = '';
            document.getElementById('new_pass').value = '';
            document.getElementById('confirm_pass').value = '';
        } else {
            document.getElementById('otpMsg').innerHTML = res.message || 'Invalid OTP';
        }
    } catch(e) {
        document.getElementById('otpMsg').innerHTML = 'Error: ' + e.message;
    } finally { hideLoader(); }
});

// Step 4: Reset password
document.getElementById('resetPassBtn').addEventListener('click', async function() {
    const username = document.getElementById('reset_username').value;
    const newPass = document.getElementById('new_pass').value;
    const confirmPass = document.getElementById('confirm_pass').value;
    if (!newPass) {
        document.getElementById('resetMsg').innerHTML = 'New password required';
        return;
    }
    if (newPass !== confirmPass) {
        document.getElementById('resetMsg').innerHTML = 'Passwords do not match';
        return;
    }
    showLoader();
    try {
        const res = await apiCall('reset_password.php', 'POST', { username, newPassword: newPass });
        if (res.success) {
            alert('Password updated! Please login with new password.');
            closeModal('resetPasswordModal');
            // Clear login fields (optional)
            document.getElementById('login-pass').value = '';
        } else {
            document.getElementById('resetMsg').innerHTML = res.message || 'Failed to reset password';
        }
    } catch(e) {
        document.getElementById('resetMsg').innerHTML = 'Error: ' + e.message;
    } finally { hideLoader(); }
});



// ========== LOAD DASHBOARD STATS ON LOGIN PAGE ==========
async function loadLoginPageStats() {
    console.log('🔄 Loading login page stats...');
    
    try {
        const response = await fetch('http://localhost:3000/api/stats.php');
        const data = await response.json();
        
        if (data.success) {
            // Update stats with animation
            animateNumber('stat-patients', data.total_patients);
            animateNumber('stat-appointments', data.total_appointments);
            animateNumber('stat-doctors', data.total_doctors);
            
            console.log(`✅ Stats loaded: ${data.total_patients} patients, ${data.total_appointments} appointments, ${data.total_doctors} doctors`);
        } else {
            console.error('Failed to load stats:', data.error);
        }
    } catch(err) {
        console.error('Error loading stats:', err);
        // Keep default values if API fails
    }
}

// Number animation function
function animateNumber(elementId, targetValue) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startValue = parseInt(element.innerText.replace(/,/g, '')) || 0;
    const duration = 1000; // 1 second
    const startTime = performance.now();
    
    function updateNumber(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        const currentValue = Math.floor(startValue + (targetValue - startValue) * easeOutQuart);
        
        element.innerText = currentValue.toLocaleString('en-IN');
        
        if (progress < 1) {
            requestAnimationFrame(updateNumber);
        } else {
            element.innerText = targetValue.toLocaleString('en-IN');
        }
    }
    
    requestAnimationFrame(updateNumber);
}

// Call this when page loads
document.addEventListener('DOMContentLoaded', function() {
    loadLoginPageStats();
    
    // Refresh stats every 30 seconds
    setInterval(loadLoginPageStats, 30000);
});
