import { usersAPI, tasksAPI, sessionAPI } from './api.js';
import { uiHelpers } from './ui-helpers.js';

let currentUsers = [];
let currentTasks = [];
let roleFilter = 'all';
let editingUserId = null;

document.addEventListener('DOMContentLoaded', async () => {
    const session = sessionAPI.get();

    if (!session || session.role !== 'admin') {
        window.location.href = '../views/login.html';
        return;
    }

    await loadData();
    setupEventListeners();
    uiHelpers.updateSidebarUser(session);
    uiHelpers.initTheme();
});

async function loadData() {
    try {
        const [users, tasks] = await Promise.all([
            usersAPI.getAll(),
            tasksAPI.getAll()
        ]);
        currentUsers = users;
        currentTasks = tasks;
        renderUsers();
    } catch (error) {
        uiHelpers.showAlert('danger', 'Error loading data: ' + error.message);
    }
}

function renderUsers() {
    const container = document.getElementById('usersContainer');
    if (!container) return;

    let filteredUsers = currentUsers;

    if (roleFilter !== 'all') {
        filteredUsers = currentUsers.filter(u => u.role === roleFilter);
    }

    const searchTerm = document.getElementById('userSearch')?.value.toLowerCase();
    if (searchTerm) {
        filteredUsers = filteredUsers.filter(u =>
            u.name.toLowerCase().includes(searchTerm) ||
            u.email.toLowerCase().includes(searchTerm)
        );
    }

    if (filteredUsers.length === 0) {
        container.innerHTML = `<tr><td colspan="5" class="text-center" style="padding: 40px; color: var(--text-muted);">No users found.</td></tr>`;
        return;
    }

    container.innerHTML = filteredUsers.map(user => createUserRow(user)).join('');
}

function createUserRow(user) {
    const userTasks = currentTasks.filter(t => t.userId == user.id);
    const completedCount = userTasks.filter(t => t.status === 'completed').length;

    return `
        <tr class="fade-in">
            <td>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <img src="${user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random`}" 
                         style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;">
                    <div>
                        <div style="font-weight: 600;">${uiHelpers.escapeHtml(user.name)}</div>
                        <div style="font-size: 12px; color: var(--text-muted);">${uiHelpers.escapeHtml(user.email)}</div>
                    </div>
                </div>
            </td>
            <td>
                <span class="badge-status ${user.role === 'admin' ? 'status-in-progress' : 'status-completed'}" style="text-transform: capitalize;">
                    ${user.role}
                </span>
            </td>
            <td>
                <div style="font-size: 13px;">
                    <span style="font-weight: 600;">${userTasks.length}</span> Total 
                    <span style="color: var(--text-muted);">(${completedCount} done)</span>
                </div>
            </td>
            <td>
                <span style="display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--success); font-weight: 500;">
                    <div style="width: 8px; height: 8px; border-radius: 50%; background: var(--success);"></div> Active
                </span>
            </td>
            <td>
                <div style="display: flex; gap: 10px; align-items: center;">
                    <button onclick="editUser('${user.id}')" style="background: none; border: none; cursor: pointer;" title="Edit User">
                        <img src="../assets/img/icon_edit.png" style="width: 16px;">
                    </button>
                    ${user.role !== 'admin' ? `
                    <button onclick="deleteUser('${user.id}')" style="background: none; border: none; cursor: pointer; color: var(--danger); font-size: 16px;" title="Delete User">
                        🗑️
                    </button>` : ''}
                </div>
            </td>
        </tr>
    `;
}

function setupEventListeners() {
    document.getElementById('createUserBtn')?.addEventListener('click', () => openUserModal());
    document.getElementById('userForm')?.addEventListener('submit', handleUserSubmit);
    document.getElementById('userSearch')?.addEventListener('input', () => renderUsers());

    document.querySelectorAll('[data-filter]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            roleFilter = e.target.dataset.filter;
            document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderUsers();
        });
    });
}

window.openUserModal = function (user = null) {
    const modal = document.getElementById('userModal');
    const form = document.getElementById('userForm');
    const title = document.getElementById('modalTitle');
    const passGroup = document.getElementById('passwordGroup');

    if (!modal || !form) return;

    editingUserId = user ? user.id : null;

    if (user) {
        title.textContent = 'Edit User Account';
        document.getElementById('userName').value = user.name;
        document.getElementById('userEmail').value = user.email;
        document.getElementById('userRole').value = user.role;
        passGroup.style.display = 'none';
        document.getElementById('userPassword').required = false;
    } else {
        title.textContent = 'Create New User';
        form.reset();
        passGroup.style.display = 'block';
        document.getElementById('userPassword').required = true;
    }

    modal.classList.add('active');
};

window.closeUserModal = function () {
    const modal = document.getElementById('userModal');
    if (modal) {
        modal.classList.remove('active');
        editingUserId = null;
    }
};

async function handleUserSubmit(e) {
    e.preventDefault();

    const userData = {
        name: document.getElementById('userName').value,
        email: document.getElementById('userEmail').value,
        role: document.getElementById('userRole').value
    };

    if (!editingUserId) {
        userData.password = document.getElementById('userPassword').value;
    }

    try {
        if (editingUserId) {
            await usersAPI.update(editingUserId, userData);
            uiHelpers.showAlert('success', 'User updated successfully');
        } else {
            const existing = currentUsers.find(u => u.email === userData.email);
            if (existing) throw new Error('Email already registered');

            await usersAPI.register(userData);
            uiHelpers.showAlert('success', 'User created successfully');
        }
        closeUserModal();
        await loadData();
    } catch (error) {
        uiHelpers.showAlert('danger', error.message);
    }
}

window.editUser = async function (userId) {
    try {
        const user = await usersAPI.getById(userId);
        openUserModal(user);
    } catch (error) {
        uiHelpers.showAlert('danger', error.message);
    }
};

window.deleteUser = async function (userId) {
    if (confirm('Are you sure you want to delete this user?')) {
        try {
            await usersAPI.delete(userId);
            uiHelpers.showAlert('success', 'User deleted');
            await loadData();
        } catch (error) {
            uiHelpers.showAlert('danger', error.message);
        }
    }
};
