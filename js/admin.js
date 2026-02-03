import { tasksAPI, usersAPI, sessionAPI, activityAPI } from './api.js';
import { uiHelpers } from './ui-helpers.js';

let currentTasks = [];
let currentUsers = [];
let currentFilter = 'all';
let currentView = 'table';
let editingTaskId = null;

document.addEventListener('DOMContentLoaded', async () => {
    const session = sessionAPI.get();
    if (!session || session.role !== 'admin') {
        window.location.href = '../views/login.html';
        return;
    }

    setupEventListeners();
    uiHelpers.initTheme();
    uiHelpers.updateSidebarUser(session);
    await refreshAdminDashboard();
});

async function refreshAdminDashboard() {
    showAdminSkeletons();
    try {
        const [tasks, users, activities] = await Promise.all([
            tasksAPI.getAll(),
            usersAPI.getAll(),
            activityAPI.getAll()
        ]);
        currentTasks = tasks;
        currentUsers = users.filter(u => u.role === 'user');
        renderAdminContent();
        renderActivityFeed(activities);
        await loadAdminStats();
    } catch (error) {
        console.error('Error refreshing admin dashboard:', error);
    }
}

function showAdminSkeletons() {
    const container = document.getElementById('tasksContainer');
    if (container) {
        container.innerHTML = Array(3).fill('<tr><td colspan="6"><div class="skeleton skeleton-text"></div></td></tr>').join('');
    }
}

function renderAdminContent() {
    if (currentView === 'table') {
        renderAdminTable();
    } else {
        renderAdminKanban();
    }
}

function renderAdminTable() {
    const table = document.getElementById('tasksTable');
    const kanban = document.getElementById('kanbanContainer');
    const container = document.getElementById('tasksContainer');
    if (table) table.style.display = 'table';
    if (kanban) kanban.style.display = 'none';
    if (!container) return;

    const tasks = getFilteredTasks();
    if (tasks.length === 0) {
        container.innerHTML = `<tr><td colspan="6" class="text-center" style="padding: 40px; color: var(--text-muted);">No global tasks found.</td></tr>`;
        return;
    }

    container.innerHTML = tasks.map(task => {
        const user = currentUsers.find(u => u.id === task.userId) || { name: 'Unknown' };
        const statusClasses = { 'pending': 'status-pending', 'in-progress': 'status-in-progress', 'completed': 'status-completed' };
        return `
            <tr class="fade-in">
                <td><div style="font-weight: 600;">${uiHelpers.escapeHtml(task.title)}</div><div style="font-size: 11px; color: var(--text-muted);">#ID-${task.id}</div></td>
                <td><div style="font-size: 13px; font-weight: 500;">${uiHelpers.escapeHtml(user.name)}</div></td>
                <td><span class="badge-status ${statusClasses[task.status]}">${task.status}</span></td>
                <td><img src="../assets/img/${task.priority === 'high' ? 'priority_high.png' : 'Group.png'}" style="width: 14px;"> ${task.priority}</td>
                <td>${uiHelpers.formatDate(task.dueDate)}</td>
                <td>
                    <div style="display: flex; gap: 8px;">
                        <button onclick="editAdminTask('${task.id}')" class="btn-icon"><img src="../assets/img/icon_edit.png" style="width: 16px;"></button>
                        <button onclick="deleteAdminTask('${task.id}')" class="btn-icon">🗑️</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderAdminKanban() {
    const table = document.getElementById('tasksTable');
    const kanban = document.getElementById('kanbanContainer');
    if (table) table.style.display = 'none';
    if (!kanban) return;
    kanban.style.display = 'grid';

    const tasks = getFilteredTasks();
    const columns = [
        { id: 'pending', title: 'Pending' },
        { id: 'in-progress', title: 'In Progress' },
        { id: 'completed', title: 'Completed' }
    ];

    kanban.innerHTML = columns.map(col => `
        <div class="kanban-column" ondragover="event.preventDefault()" ondrop="handleAdminDrop(event, '${col.id}')">
            <div class="kanban-column-header">
                <span class="kanban-column-title">${col.title}</span>
                <span class="badge-status">${tasks.filter(t => t.status === col.id).length}</span>
            </div>
            <div class="kanban-tasks">
                ${tasks.filter(t => t.status === col.id).map(task => {
        const user = currentUsers.find(u => u.id === task.userId) || { name: 'Unknown' };
        return `
                        <div class="kanban-card" draggable="true" ondragstart="handleDragStart(event, '${task.id}')">
                            <div style="font-weight: 700; margin-bottom: 4px;">${uiHelpers.escapeHtml(task.title)}</div>
                            <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 8px;">For: ${uiHelpers.escapeHtml(user.name)}</div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span class="badge-status status-${task.status}">${task.priority}</span>
                                <button onclick="editAdminTask('${task.id}')" class="btn-icon">✏️</button>
                            </div>
                        </div>
                    `;
    }).join('')}
            </div>
        </div>
    `).join('');
}

window.handleDragStart = (e, id) => {
    e.dataTransfer.setData('taskId', id);
    e.target.classList.add('dragging');
};

window.handleAdminDrop = async (e, newStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('taskId');
    await tasksAPI.update(id, { status: newStatus });
    const session = sessionAPI.get();
    await activityAPI.log(session.id, session.name, 'Admin: Status move', `Task ${id} to ${newStatus}`);
    await refreshAdminDashboard();
};

function renderActivityFeed(activities) {
    const feed = document.getElementById('activityFeed');
    if (!feed) return;
    if (activities.length === 0) {
        feed.innerHTML = `
            <div style="text-align: center; padding: 48px 20px; color: var(--text-muted);">
                <i data-lucide="inbox" style="width: 48px; height: 48px; margin-bottom: 16px; opacity: 0.2;"></i>
                <p>No system activity recorded yet.</p>
            </div>
        `;
        if (window.lucide) lucide.createIcons();
        return;
    }

    const INITIAL_VISIBLE = 4;
    const hasMore = activities.length > INITIAL_VISIBLE;

    const activityItems = activities.map((act, index) => {
        let icon = 'activity';
        let iconColor = 'var(--primary)';

        const action = act.action.toLowerCase();
        if (action.includes('created')) { icon = 'plus-circle'; iconColor = 'var(--success)'; }
        else if (action.includes('updated') || action.includes('move')) { icon = 'refresh-cw'; iconColor = 'var(--info)'; }
        else if (action.includes('deleted')) { icon = 'trash-2'; iconColor = 'var(--danger)'; }
        else if (action.includes('completed')) { icon = 'check-circle'; iconColor = 'var(--success)'; }

        const isHidden = hasMore && index >= INITIAL_VISIBLE;

        return `
            <div class="activity-item fade-in ${isHidden ? 'activity-hidden' : ''}" style="border-left-color: ${iconColor}; ${isHidden ? 'display: none;' : ''}">
                <div class="activity-icon" style="color: ${iconColor}">
                    <i data-lucide="${icon}" style="width: 18px; height: 18px;"></i>
                </div>
                <div class="activity-content">
                    <div style="color: var(--text-main); font-size: 14px;">
                        <span style="font-weight: 700;">${uiHelpers.escapeHtml(act.userName)}</span> 
                        ${uiHelpers.escapeHtml(act.action)}
                    </div>
                    ${act.details ? `<div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">"${uiHelpers.escapeHtml(act.details)}"</div>` : ''}
                    <div class="activity-time" style="margin-top: 6px; display: flex; align-items: center; gap: 4px;">
                        <i data-lucide="clock" style="width: 12px; height: 12px;"></i>
                        ${new Date(act.createdAt).toLocaleString()}
                    </div>
                </div>
            </div>
        `;
    }).join('');

    const showMoreButton = hasMore ? `
        <div style="text-align: center; margin-top: 16px;">
            <button id="activityShowMore" class="btn btn-outline" style="display: inline-flex; align-items: center; gap: 8px; font-size: 13px;">
                <i data-lucide="chevron-down" style="width: 16px; height: 16px;"></i>
                <span>Show More (${activities.length - INITIAL_VISIBLE} more)</span>
            </button>
        </div>
    ` : '';

    feed.innerHTML = activityItems + showMoreButton;

    if (hasMore) {
        const showMoreBtn = document.getElementById('activityShowMore');
        let isExpanded = false;

        showMoreBtn?.addEventListener('click', () => {
            isExpanded = !isExpanded;
            const hiddenItems = feed.querySelectorAll('.activity-hidden');
            const icon = showMoreBtn.querySelector('[data-lucide]');
            const text = showMoreBtn.querySelector('span');

            hiddenItems.forEach(item => {
                item.style.display = isExpanded ? 'flex' : 'none';
            });

            if (isExpanded) {
                icon.setAttribute('data-lucide', 'chevron-up');
                text.textContent = 'Show Less';
            } else {
                icon.setAttribute('data-lucide', 'chevron-down');
                text.textContent = `Show More (${activities.length - INITIAL_VISIBLE} more)`;
            }

            if (window.lucide) lucide.createIcons();
        });
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}

async function loadAdminStats() {
    const stats = await tasksAPI.getGlobalStats();
    const container = document.getElementById('statsContainer');
    if (container) {
        container.innerHTML = `
            <div class="stat-card">
                <div class="stat-info"><div class="stat-label">System Tasks</div><div class="stat-value">${stats.totalTasks}</div></div>
                <div class="stat-icon" style="background: none;"><img src="../assets/img/icon_stats_total.svg" style="width: 44px;"></div>
            </div>
            <div class="stat-card">
                <div class="stat-info"><div class="stat-label">Active Users</div><div class="stat-value">${stats.totalUsers}</div></div>
                <div class="stat-icon" style="background: none;"><img src="../assets/img/icon_user.svg" style="width: 32px;"></div>
            </div>
            <div class="stat-card">
                <div class="stat-info"><div class="stat-label">System Performance</div><div class="stat-value">${Math.round((stats.completed / stats.totalTasks) * 100)}%</div></div>
                <div class="stat-icon" style="background: none;"><img src="../assets/img/icon_stats_completed.png" style="width: 44px;"></div>
            </div>
        `;
    }
}

function setupEventListeners() {
    document.getElementById('taskForm')?.addEventListener('submit', handleAdminTaskSubmit);
    document.getElementById('taskSearch')?.addEventListener('input', () => renderAdminContent());
    document.querySelectorAll('[data-filter]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentFilter = e.target.dataset.filter;
            document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderAdminContent();
        });
    });
    document.getElementById('tableViewBtn')?.addEventListener('click', () => { currentView = 'table'; document.getElementById('tableViewBtn').classList.add('active'); document.getElementById('kanbanViewBtn').classList.remove('active'); renderAdminContent(); });
    document.getElementById('kanbanViewBtn')?.addEventListener('click', () => { currentView = 'kanban'; document.getElementById('kanbanViewBtn').classList.add('active'); document.getElementById('tableViewBtn').classList.remove('active'); renderAdminContent(); });

    document.getElementById('createTaskBtn')?.addEventListener('click', () => window.openTaskModal());
}

function getFilteredTasks() {
    let filtered = currentTasks;
    if (currentFilter !== 'all') filtered = currentTasks.filter(t => t.status === currentFilter);
    const search = document.getElementById('taskSearch')?.value.toLowerCase();
    if (search) {
        filtered = filtered.filter(t => {
            const user = currentUsers.find(u => u.id === t.userId);
            return t.title.toLowerCase().includes(search) || (user && user.name.toLowerCase().includes(search));
        });
    }
    return filtered;
}

window.editAdminTask = async (id) => {
    const task = await tasksAPI.getById(id);
    window.openTaskModal(task);
};

window.deleteAdminTask = async (id) => {
    if (confirm('Delete this task globally?')) {
        await tasksAPI.delete(id);
        const session = sessionAPI.get();
        await activityAPI.log(session.id, session.name, 'Admin: Deleted task', `Task ID: ${id}`);
        await refreshAdminDashboard();
    }
};

async function handleAdminTaskSubmit(e) {
    e.preventDefault();
    const session = sessionAPI.get();
    const taskData = {
        userId: document.getElementById('taskUserId').value,
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDescription').value,
        dueDate: document.getElementById('taskDueDate').value,
        status: document.getElementById('taskStatus').value,
        priority: document.getElementById('taskPriority').value
    };
    if (editingTaskId) {
        await tasksAPI.update(editingTaskId, taskData);
        await activityAPI.log(session.id, session.name, 'Admin: Updated task', taskData.title);
    } else {
        await tasksAPI.create(taskData);
        await activityAPI.log(session.id, session.name, 'Admin: Created task', taskData.title);
    }
    window.closeTaskModal();
    await refreshAdminDashboard();
}

window.openTaskModal = function (task = null) {
    const modal = document.getElementById('taskModal');
    const userSelect = document.getElementById('taskUserId');
    if (userSelect) {
        userSelect.innerHTML = currentUsers.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
    }
    editingTaskId = task ? task.id : null;
    if (task) {
        document.getElementById('modalTitle').textContent = 'Edit Assignment';
        document.getElementById('taskUserId').value = task.userId;
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDescription').value = task.description;
        document.getElementById('taskStatus').value = task.status;
        document.getElementById('taskPriority').value = task.priority;
        document.getElementById('taskDueDate').value = task.dueDate;
    } else {
        document.getElementById('modalTitle').textContent = 'New Assignment';
        document.getElementById('taskForm').reset();
    }
    modal.classList.add('active');
};

window.closeTaskModal = () => { document.getElementById('taskModal').classList.remove('active'); editingTaskId = null; };
