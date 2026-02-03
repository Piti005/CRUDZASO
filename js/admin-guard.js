import { sessionAPI } from './api.js';

const session = sessionAPI.get();

if (!session) {
    window.location.href = '../views/login.html';
} else if (session.role !== 'admin') {
    window.location.href = '../views/dashboard.html';
}

console.log('Admin guard: Acceso permitido para', session.name);