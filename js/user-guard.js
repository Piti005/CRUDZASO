import { sessionAPI } from './api.js';

const session = sessionAPI.get();

if (!session) {
    window.location.href = '../views/login.html';
} else if (session.role === 'admin') {
    window.location.href = '../views/admin-dashboard.html';
}
console.log('User guard: Acceso permitido para', session.name);