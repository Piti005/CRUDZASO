import { usersAPI, tasksAPI, sessionAPI } from './api.js';
import { uiHelpers } from './ui-helpers.js';

document.addEventListener('DOMContentLoaded', async () => {
    const session = sessionAPI.get();

    if (!session) {
        window.location.href = '../views/login.html';
        return;
    }

    try {
        const userId = String(session.id);

        await loadProfile(userId);
        await loadProfileStats(userId);
        uiHelpers.updateSidebarUser(session);
        uiHelpers.initTheme();
        setupEventListeners();
    } catch (err) {
        console.error('Profile page error:', err);
    }
});

async function loadProfile(userId) {
    try {
        const user = await usersAPI.getById(userId);
        if (!user) throw new Error('User not found');

        const userIdDisplay = !isNaN(user.id) ? `CZ-${10000 + parseInt(user.id)}` : user.id;

        // Form fields
        if (document.getElementById('id-display')) document.getElementById('id-display').value = userIdDisplay;
        if (document.getElementById('name')) document.getElementById('name').value = user.name;
        if (document.getElementById('email')) document.getElementById('email').value = user.email;

        // Display values
        if (document.getElementById('displayName')) document.getElementById('displayName').textContent = user.name;
        if (document.getElementById('displayEmail')) document.getElementById('displayEmail').textContent = user.email;
        if (document.getElementById('displayRole')) {
            document.getElementById('displayRole').textContent = user.role.toUpperCase();
            document.getElementById('displayRole').className = `badge-status ${user.role === 'admin' ? 'status-in-progress' : 'status-completed'}`;
        }

        const avatarImg = document.getElementById('profileAvatarLarge');
        if (avatarImg) {
            avatarImg.src = user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random`;
        }
    } catch (err) {
        uiHelpers.showAlert('danger', 'Failed to load profile');
    }
}

async function loadProfileStats(userId) {
    try {
        const stats = await tasksAPI.getStatsByUser(userId);
        const taskCount = document.getElementById('taskCount');
        if (taskCount) taskCount.textContent = stats.total;
    } catch (err) {
        console.error('Stats error:', err);
    }
}

function setupEventListeners() {
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const session = sessionAPI.get();
            const updatedData = {
                name: document.getElementById('name').value,
                email: document.getElementById('email').value
            };

            try {
                const updatedUser = await usersAPI.update(session.id, updatedData);
                sessionAPI.save(updatedUser);
                uiHelpers.updateSidebarUser(updatedUser);

                // Refresh local display content
                if (document.getElementById('displayName')) document.getElementById('displayName').textContent = updatedUser.name;
                if (document.getElementById('displayEmail')) document.getElementById('displayEmail').textContent = updatedUser.email;

                uiHelpers.showAlert('success', 'Profile updated successfully');
                if (window.toggleEditMode) window.toggleEditMode();
            } catch (err) {
                uiHelpers.showAlert('danger', 'Update failed');
            }
        });
    }
}
