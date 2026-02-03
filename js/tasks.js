import { tasksAPI, sessionAPI, activityAPI } from './api.js';
import { uiHelpers } from './ui-helpers.js';

let currentTasks = [];
let currentFilter = 'all';
let currentView = 'table';
let editingTaskId = null;

document.addEventListener('DOMContentLoaded', async () => {
    const session = sessionAPI.get();

    if (!session) {
        window.location.href = '../views/login.html';
        return;
    }


    setupEventListeners();
    uiHelpers.initTheme();
    uiHelpers.updateSidebarUser(session);


    await refreshContent();
});

async function refreshContent() {
    showSkeletons();
    try {
        const session = sessionAPI.get();
        if (session.role === 'admin') {
            currentTasks = await tasksAPI.getAll();
        } else {
            currentTasks = await tasksAPI.getByUser(session.id);
        }
        renderContent();
        await loadStats();
    } catch (error) {
        uiHelpers.showAlert('danger', 'Error: ' + error.message);
    }
}

function showSkeletons() {
    const container = document.getElementById('tasksContainer');
    if (container) {
        container.innerHTML = Array(3).fill('<tr><td colspan="5"><div class="skeleton skeleton-text"></div></td></tr>').join('');
    }
}

function renderContent() {
    if (currentView === 'table') {
        renderTasksTable();
    } else {
        renderKanban();
    }
}

function renderTasksTable() {
    const table = document.getElementById('tasksTable');
    const kanban = document.getElementById('kanbanContainer');
    const container = document.getElementById('tasksContainer');

    if (table) table.style.display = 'table';
    if (kanban) kanban.style.display = 'none';
    if (!container) return;

    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0) {
        container.innerHTML = `<tr><td colspan="5" class="text-center" style="padding: 40px; color: var(--text-muted);">No tasks found.</td></tr>`;
        return;
    }

    container.innerHTML = filteredTasks.map(task => createTaskRow(task)).join('');
}

function getFilteredTasks() {
    let filtered = currentTasks;
    if (currentFilter !== 'all') {
        filtered = currentTasks.filter(task => task.status === currentFilter);
    }

    const searchTerm = document.getElementById('taskSearch')?.value.toLowerCase();
    if (searchTerm) {
        filtered = filtered.filter(task =>
            task.title.toLowerCase().includes(searchTerm) ||
            task.description.toLowerCase().includes(searchTerm)
        );
    }
    return filtered;
}

function createTaskRow(task) {
    const statusClasses = { 'pending': 'status-pending', 'in-progress': 'status-in-progress', 'completed': 'status-completed' };
    const statusTexts = { 'pending': 'Pending', 'in-progress': 'In Progress', 'completed': 'Completed' };

    const dueDate = new Date(task.dueDate);
    const today = new Date();
    const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
    const isUrgent = diffDays <= 1 && task.status !== 'completed';

    return `
        <tr class="fade-in ${isUrgent ? 'task-urgent' : ''}">
            <td>
                <div style="font-weight: 600;">${uiHelpers.escapeHtml(task.title)} ${isUrgent ? '🔥' : ''}</div>
                <div style="font-size: 11px; color: var(--text-muted);">${uiHelpers.escapeHtml(task.description).substring(0, 30)}...</div>
            </td>
            <td><span class="badge-status ${statusClasses[task.status]}">${statusTexts[task.status]}</span></td>
            <td><div style="display: flex; align-items: center; gap: 8px;">
                <img src="../assets/img/${task.priority === 'high' ? 'priority_high.png' : task.priority === 'medium' ? 'Background(2).png' : 'Group.png'}" style="width: 14px;">
                ${task.priority}
            </div></td>
            <td style="${isUrgent ? 'color: var(--danger); font-weight: 700;' : ''}">${isUrgent ? '⏰' : ''} ${uiHelpers.formatDate(task.dueDate)}</td>
            <td>
                <div style="display: flex; gap: 10px;">
                    <button onclick="editTask('${task.id}')" class="btn-icon"><img src="../assets/img/icon_edit.png" style="width: 18px;"></button>
                    ${task.status !== 'completed' ? `<button onclick="markAsCompleted('${task.id}')" class="btn-icon">✅</button>` : ''}
                </div>
            </td>
        </tr>
    `;
}

function renderKanban() {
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
        <div class="kanban-column" ondragover="event.preventDefault()" ondrop="handleDrop(event, '${col.id}')">
            <div class="kanban-column-header">
                <span class="kanban-column-title">${col.title}</span>
                <span class="badge-status">${tasks.filter(t => t.status === col.id).length}</span>
            </div>
            <div class="kanban-tasks" id="kanban-${col.id}">
                ${tasks.filter(t => t.status === col.id).map(task => `
                    <div class="kanban-card" draggable="true" ondragstart="handleDragStart(event, '${task.id}')" onclick="editTask('${task.id}')">
                        <div style="font-weight: 700; margin-bottom: 8px; font-size: 14px;">${uiHelpers.escapeHtml(task.title)}</div>
                        <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">${uiHelpers.escapeHtml(task.description).substring(0, 50)}</div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span class="badge-status status-${task.status}">${task.priority}</span>
                            <span style="font-size: 11px; color: var(--text-muted);">${uiHelpers.formatDate(task.dueDate)}</span>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

window.handleDragStart = (e, taskId) => {
    e.dataTransfer.setData('taskId', taskId);
    e.target.classList.add('dragging');
};

window.handleDrop = async (e, newStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('taskId');
    const card = document.querySelector('.kanban-card.dragging');
    if (card) card.classList.remove('dragging');

    try {
        await tasksAPI.update(taskId, { status: newStatus });
        const session = sessionAPI.get();
        await activityAPI.log(session.id, session.name, 'Updated task status (Kanban)', `Task ID: ${taskId} to ${newStatus}`);
        await refreshContent();
    } catch (error) {
        uiHelpers.showAlert('danger', error.message);
    }
};

async function loadStats() {
    try {
        const session = sessionAPI.get();
        const stats = await tasksAPI.getStatsByUser(session.id);
        renderUserStats(stats);
    } catch (error) { }
}

function renderUserStats(stats) {
    const container = document.getElementById('statsContainer');
    if (container) {
        container.innerHTML = `
            <div class="stat-card">
                <div class="stat-info"><div class="stat-label">Total</div><div class="stat-value">${stats.total}</div></div>
                <div class="stat-icon" style="background: none;"><img src="../assets/img/icon_stats_total.svg" style="width: 44px;"></div>
            </div>
            <div class="stat-card">
                <div class="stat-info"><div class="stat-label">In Progress</div><div class="stat-value">${stats.inProgress}</div></div>
                <div class="stat-icon" style="background: none;"><img src="../assets/img/icon_stats_progress.png" style="width: 44px;"></div>
            </div>
            <div class="stat-card">
                <div class="stat-info"><div class="stat-label">Completed</div><div class="stat-value">${stats.completed}</div></div>
                <div class="stat-icon" style="background: none;"><img src="../assets/img/icon_stats_completed.png" style="width: 44px;"></div>
            </div>
        `;
    }

    const circle = document.getElementById('productivityCircle');
    const rateText = document.getElementById('completionRateText');
    if (circle && rateText) {
        const rate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
        rateText.textContent = `${rate}%`;
        circle.style.background = `conic-gradient(var(--primary) ${rate}%, #eee ${rate}%)`;
    }
}

function setupEventListeners() {
    document.getElementById('taskForm')?.addEventListener('submit', handleTaskSubmit);
    document.getElementById('taskSearch')?.addEventListener('input', () => renderContent());

    document.querySelectorAll('[data-filter]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentFilter = e.target.dataset.filter;
            document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderContent();
        });
    });

    document.getElementById('tableViewBtn')?.addEventListener('click', () => {
        currentView = 'table';
        document.getElementById('tableViewBtn').classList.add('active');
        document.getElementById('kanbanViewBtn').classList.remove('active');
        renderContent();
    });

    document.getElementById('kanbanViewBtn')?.addEventListener('click', () => {
        currentView = 'kanban';
        document.getElementById('kanbanViewBtn').classList.add('active');
        document.getElementById('tableViewBtn').classList.remove('active');
        renderContent();
    });
}

async function handleTaskSubmit(e) {
    e.preventDefault();
    const session = sessionAPI.get();
    const taskData = {
        userId: session.id,
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDescription').value,
        dueDate: document.getElementById('taskDueDate').value,
        status: document.getElementById('taskStatus').value,
        priority: document.getElementById('taskPriority').value,
        createdAt: new Date().toISOString()
    };

    try {
        if (editingTaskId) {
            await tasksAPI.update(editingTaskId, taskData);
            await activityAPI.log(session.id, session.name, 'Updated task', taskData.title);
            uiHelpers.showAlert('success', 'Task updated');
        } else {
            await tasksAPI.create(taskData);
            await activityAPI.log(session.id, session.name, 'Created new task', taskData.title);
            uiHelpers.showAlert('success', 'Task created');
        }
        window.closeTaskModal();
        await refreshContent();
    } catch (error) {
        uiHelpers.showAlert('danger', error.message);
    }
}

window.editTask = async function (id) {
    const task = await tasksAPI.getById(id);
    window.openTaskModal(task);
};

window.markAsCompleted = async function (id) {
    await tasksAPI.update(id, { status: 'completed' });
    const session = sessionAPI.get();
    await activityAPI.log(session.id, session.name, 'Completed task (Quick Action)', `Task ID: ${id}`);
    await refreshContent();
};

window.openTaskModal = function (task = null) {
    const modal = document.getElementById('taskModal');
    editingTaskId = task ? task.id : null;
    if (task) {
        document.getElementById('modalTitle').textContent = 'Edit Task';
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDescription').value = task.description;
        document.getElementById('taskDueDate').value = task.dueDate;
        document.getElementById('taskStatus').value = task.status;
        document.getElementById('taskPriority').value = task.priority;
    } else {
        document.getElementById('modalTitle').textContent = 'New Task';
        document.getElementById('taskForm').reset();
    }
    renderComments(task);
    modal.classList.add('active');
};

function renderComments(task) {
    let container = document.getElementById('commentsSection');
    if (!container) return;
    if (!task) { container.style.display = 'none'; return; }
    container.style.display = 'block';
    const comments = task.comments || [];
    container.innerHTML = `
        <h4 style="font-size: 14px; margin-bottom: 12px;">Notes</h4>
        <div id="commentFeed" style="max-height: 150px; overflow-y: auto; margin-bottom: 10px;">
            ${comments.map(c => `<div class="comment-bubble"><strong>${uiHelpers.escapeHtml(c.userName)}:</strong> ${uiHelpers.escapeHtml(c.text)}</div>`).join('')}
        </div>
        <div style="display: flex; gap: 8px;">
            <input type="text" id="newCommentText" class="input-field" placeholder="Add note...">
            <button type="button" onclick="handleAddComment('${task.id}')" class="btn btn-primary">Send</button>
        </div>
    `;
}

window.handleAddComment = async function (taskId) {
    const text = document.getElementById('newCommentText').value;
    const session = sessionAPI.get();
    await tasksAPI.addComment(taskId, { text, userName: session.name, role: session.role });
    const updated = await tasksAPI.getById(taskId);
    renderComments(updated);
};

window.closeTaskModal = () => document.getElementById('taskModal').classList.remove('active');
