import { sessionAPI } from './api.js';

window.logout = function () {
    if (confirm('Are you sure you want to log out?')) {
        sessionAPI.clear();
        window.location.href = '../views/login.html';
    }
};