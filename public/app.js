import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Initialize Firebase
let app;
let auth;
let provider;

async function initApp() {
    try {
        const response = await fetch('/api/config');
        const firebaseConfig = await response.json();

        app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        provider = new GoogleAuthProvider();

        // Setup Auth Listener
        onAuthStateChanged(auth, (user) => {
            if (user) {
                showDashboard(user);
                syncUserWithBackend(user);
            } else {
                showLogin();
            }
        });

        console.log("Firebase Initialized with config from backend");
    } catch (e) {
        console.error("Failed to initialize Firebase:", e);
        showOutput("Failed to load configuration. Check console.");
    }
}

// Call init
initApp();

// UI Elements
const authContainer = document.getElementById('auth-container');
const loginView = document.getElementById('login-view');
const registerView = document.getElementById('register-view');
const tabBtns = document.querySelectorAll('.tab-btn');

const dashboardSection = document.getElementById('dashboard-section');

// Login Inputs
const loginEmailInput = document.getElementById('login-email');
const loginPasswordInput = document.getElementById('login-password');
const emailLoginBtn = document.getElementById('email-login-btn');
const googleLoginBtn = document.getElementById('google-login-btn');

// Register Inputs
const regNameInput = document.getElementById('reg-name');
const regEmailInput = document.getElementById('reg-email');
const regPasswordInput = document.getElementById('reg-password');
const regConfirmPasswordInput = document.getElementById('reg-confirm-password');
const regRoleInput = document.getElementById('reg-role');
const emailSignupBtn = document.getElementById('email-signup-btn');
const passwordStrength = document.getElementById('password-strength');
const passwordHint = document.getElementById('password-hint');
const matchHint = document.getElementById('match-hint');

// ... (existing code) ...

// Email/Password Sign Up
emailSignupBtn.addEventListener('click', () => {
    const name = regNameInput.value;
    const email = regEmailInput.value;
    const password = regPasswordInput.value;
    const confirmPassword = regConfirmPasswordInput.value;
    const role = regRoleInput.value;

    if (!email || !password || !name) {
        showOutput("Please fill in all fields");
        return;
    }

    if (password !== confirmPassword) {
        showOutput("Passwords do not match");
        return;
    }

    if (checkPasswordStrength(password) < 3) {
        showOutput("Password is too weak. Must be at least 8 chars, include a number and a special character.");
        return;
    }

    createUserWithEmailAndPassword(auth, email, password)
        .then(async (userCredential) => {
            // Signed in 
            const user = userCredential.user;

            // Update Profile with Name
            try {
                await updateProfile(user, {
                    displayName: name
                });
                console.log("Profile updated with name:", name);
            } catch (e) {
                console.error("Failed to update profile name:", e);
            }

            // Sync with backend, passing the selected role
            // Note: onAuthStateChanged will also trigger sync, but without the role.
            // We should call sync explicitly here to ensure role is set on creation.
            // The backend handles idempotency/merging.
            await syncUserWithBackend(user, role, {});

            showOutput(`Account created for ${user.email} with role: ${role}`);
        })
        .catch((error) => {
            console.error("Registration failed:", error);
            showOutput(`Registration failed: ${error.code} - ${error.message}`);
        });
});

// ... (existing code) ...

async function syncUserWithBackend(user, role = null, settings = null) {
    try {
        const token = await user.getIdToken();

        const body = {};
        if (role) body.role = role;
        if (settings) body.settings = settings;

        const response = await fetch('/api/register', { // Use /register alias for clarity
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        console.log("Backend sync response:", data);
        if (data.error) {
            console.error("Backend sync error:", data.error);
            showOutput("Backend sync failed: " + data.error);
        } else {
            // Only show output if explicit sync (to avoid noise from auto-sync)
            if (role) {
                showOutput(`Backend sync successful. User saved with role: ${data.role || 'default'}`);
            }
        }
    } catch (e) {
        console.error("Backend sync failed:", e);
        showOutput("Backend sync failed: " + e.message);
    }
}
const logoutBtn = document.getElementById('logout-btn');
const userPhoto = document.getElementById('user-photo');
const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const getTokenBtn = document.getElementById('get-token-btn');
const refreshTokenBtn = document.getElementById('refresh-token-btn');
const getDbDataBtn = document.getElementById('get-db-data-btn');
const outputArea = document.getElementById('output-area');
const outputText = document.getElementById('output-text');

// Tab Switching
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all
        tabBtns.forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.auth-view').forEach(v => v.classList.add('hidden'));
        document.querySelectorAll('.auth-view').forEach(v => v.classList.remove('active'));

        // Add active to clicked
        btn.classList.add('active');
        const tabName = btn.dataset.tab;
        const view = document.getElementById(`${tabName}-view`);
        view.classList.remove('hidden');
        view.classList.add('active');
    });
});

// Password Validation
function checkPasswordStrength(password) {
    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (/[0-9]/.test(password)) strength += 1;
    if (/[^A-Za-z0-9]/.test(password)) strength += 1;
    return strength;
}

regPasswordInput.addEventListener('input', () => {
    const password = regPasswordInput.value;
    const strength = checkPasswordStrength(password);

    passwordStrength.style.setProperty('--strength', `${(strength / 3) * 100}%`);

    if (strength === 0) {
        passwordStrength.style.setProperty('--strength-color', 'var(--danger-color)');
    } else if (strength === 1 || strength === 2) {
        passwordStrength.style.setProperty('--strength-color', '#facc15'); // Yellow
    } else {
        passwordStrength.style.setProperty('--strength-color', '#22c55e'); // Green
    }
});

regConfirmPasswordInput.addEventListener('input', () => {
    if (regConfirmPasswordInput.value !== regPasswordInput.value) {
        matchHint.classList.remove('hidden');
        matchHint.classList.add('error');
        regConfirmPasswordInput.classList.add('error');
    } else {
        matchHint.classList.add('hidden');
        matchHint.classList.remove('error');
        regConfirmPasswordInput.classList.remove('error');
    }
});

// Email/Password Login
emailLoginBtn.addEventListener('click', () => {
    const email = loginEmailInput.value;
    const password = loginPasswordInput.value;

    if (!email || !password) {
        showOutput("Please enter both email and password");
        return;
    }

    signInWithEmailAndPassword(auth, email, password)
        .catch((error) => {
            console.error("Login failed:", error);
            showOutput(`Login failed: ${error.code} - ${error.message}`);
        });
});

// Email/Password Sign Up
emailSignupBtn.addEventListener('click', () => {
    const name = regNameInput.value;
    const email = regEmailInput.value;
    const password = regPasswordInput.value;
    const confirmPassword = regConfirmPasswordInput.value;

    if (!email || !password || !name) {
        showOutput("Please fill in all fields");
        return;
    }

    if (password !== confirmPassword) {
        showOutput("Passwords do not match");
        return;
    }

    if (checkPasswordStrength(password) < 3) {
        showOutput("Password is too weak. Must be at least 8 chars, include a number and a special character.");
        return;
    }

    createUserWithEmailAndPassword(auth, email, password)
        .then(async (userCredential) => {
            // Signed in 
            const user = userCredential.user;

            // Update Profile with Name
            try {
                await updateProfile(user, {
                    displayName: name
                });
                console.log("Profile updated with name:", name);
            } catch (e) {
                console.error("Failed to update profile name:", e);
            }

            // Sync will happen automatically via onAuthStateChanged, 
            // but the name might not be in the token claims immediately.
            // We might want to force a token refresh or handle it in the sync.
            // For now, let's just let the sync happen.
            showOutput(`Account created for ${user.email}`);
        })
        .catch((error) => {
            console.error("Registration failed:", error);
            showOutput(`Registration failed: ${error.code} - ${error.message}`);
        });
});

googleLoginBtn.addEventListener('click', () => {
    signInWithPopup(auth, provider)
        .catch((error) => {
            console.error("Login failed:", error);
            showOutput(`Login failed: ${error.code} - ${error.message}`);
        });
});

logoutBtn.addEventListener('click', () => {
    signOut(auth).then(() => {
        showOutput("Signed out successfully");
    }).catch((error) => {
        console.error("Sign out error", error);
    });
});

getTokenBtn.addEventListener('click', async () => {
    const user = auth.currentUser;
    if (user) {
        try {
            const token = await user.getIdToken();
            showOutput("ID Token:\n" + token);
        } catch (e) {
            showOutput("Error getting token: " + e.message);
        }
    }
});

refreshTokenBtn.addEventListener('click', async () => {
    const user = auth.currentUser;
    if (user) {
        try {
            const token = await user.getIdToken(true);
            showOutput("Refreshed Token:\n" + token);
        } catch (e) {
            showOutput("Error refreshing token: " + e.message);
        }
    }
});

getDbDataBtn.addEventListener('click', async () => {
    const user = auth.currentUser;
    if (user) {
        try {
            const token = await user.getIdToken();
            const response = await fetch('/api/me', {
                headers: {
                    'Authorization': 'Bearer ' + token
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            showOutput("User Data from DB:\n" + JSON.stringify(data, null, 2));
        } catch (e) {
            showOutput("Error fetching DB data: " + e.message);
        }
    }
});



function showDashboard(user) {
    authContainer.classList.add('hidden');
    dashboardSection.classList.remove('hidden');

    userName.textContent = user.displayName || "User";
    userEmail.textContent = user.email;
    userPhoto.src = user.photoURL || "https://via.placeholder.com/80";

    outputArea.classList.add('hidden');
}

function showLogin() {
    authContainer.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    outputArea.classList.add('hidden');
}

function showOutput(text) {
    outputArea.classList.remove('hidden');
    outputText.textContent = text;
}
