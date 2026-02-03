

import { authAPI, sessionAPI } from './api.js';
import { uiHelpers } from './ui-helpers.js';

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const submitBtn = loginForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;

        try {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<span class="loading-dots">Signing in</span>';

            const email = document.getElementById("email").value;
            const password = document.getElementById("password").value;

            const user = await authAPI.login(email, password);
            sessionAPI.save(user);

            uiHelpers.showAlert('success', `Welcome back, ${user.name}!`);

            setTimeout(() => {
                window.location.href = user.role === "admin"
                    ? "../views/admin-dashboard.html"
                    : "../views/dashboard.html";
            }, 1000);

        } catch (error) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
            uiHelpers.showAlert('danger', error.message || 'Verification failed');
        }
    });
}

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const submitBtn = registerForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;

        try {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<span class="loading-dots">creating account</span>';

            const name = document.getElementById("name").value;
            const email = document.getElementById("email").value;
            const password = document.getElementById("password").value;

            if (password.length < 6) {
                throw new Error('Password must be at least 6 characters');
            }

            await authAPI.register({ name, email, password });
            uiHelpers.showAlert('success', 'Account created! Redirecting to login...');

            setTimeout(() => {
                window.location.href = "../views/login.html";
            }, 2000);

        } catch (error) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
            uiHelpers.showAlert('danger', error.message || 'Registration failed');
        }
    });
}