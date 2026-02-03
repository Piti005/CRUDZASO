import { sessionAPI } from './api.js';

const session = sessionAPI.get();

if (!session) {
    window.location.href = '../views/login.html';
} else {
    console.log('Auth check passed for:', session.name, 'as', session.role);
}
