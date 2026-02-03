const API_URL = "http://localhost:3000";

const handleResponse = async (response) => {
    if (!response.ok) {
        const error = await response.text();
        throw new Error(error || 'Request error');
    }
    return response.json();
};

export const authAPI = {
    async login(email, password) {
        const response = await fetch(`${API_URL}/users?email=${email}&password=${password}`);
        const users = await handleResponse(response);

        if (users.length === 0) {
            throw new Error('Invalid credentials');
        }

        return users[0];
    },

    async register(userData) {
        const existingUsers = await fetch(`${API_URL}/users?email=${userData.email}`);
        const users = await handleResponse(existingUsers);

        if (users.length > 0) {
            throw new Error('Email is already registered');
        }

        const response = await fetch(`${API_URL}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...userData, role: 'user' })
        });

        return handleResponse(response);
    }
};

export const usersAPI = {
    async getAll() {
        const response = await fetch(`${API_URL}/users`);
        return handleResponse(response);
    },

    async getById(id) {
        const response = await fetch(`${API_URL}/users/${id}`);
        return handleResponse(response);
    },
    async update(id, userData) {
        const response = await fetch(`${API_URL}/users/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });
        return handleResponse(response);
    },

    async delete(id) {
        const response = await fetch(`${API_URL}/users/${id}`, {
            method: 'DELETE'
        });
        return handleResponse(response);
    }
};

export const tasksAPI = {
    async getAll() {
        const response = await fetch(`${API_URL}/tasks`);
        const tasks = await handleResponse(response);
        return tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    async getByUser(userId) {
        const response = await fetch(`${API_URL}/tasks?userId=${userId}`);
        const tasks = await handleResponse(response);
        return tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    async getById(id) {
        const response = await fetch(`${API_URL}/tasks/${id}`);
        return handleResponse(response);
    },
    async create(taskData) {
        const response = await fetch(`${API_URL}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...taskData,
                createdAt: new Date().toISOString()
            })
        });
        return handleResponse(response);
    },

    async update(id, taskData) {
        const response = await fetch(`${API_URL}/tasks/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });
        return handleResponse(response);
    },

    async addComment(taskId, commentData) {
        const task = await this.getById(taskId);
        const comments = task.comments || [];
        comments.push({
            id: Date.now(),
            ...commentData,
            createdAt: new Date().toISOString()
        });
        return this.update(taskId, { comments });
    },

    async delete(id) {
        const response = await fetch(`${API_URL}/tasks/${id}`, {
            method: 'DELETE'
        });
        return handleResponse(response);
    },

    async getStatsByUser(userId) {
        const tasks = await this.getByUser(userId);

        return {
            total: tasks.length,
            pending: tasks.filter(t => t.status === 'pending').length,
            inProgress: tasks.filter(t => t.status === 'in-progress').length,
            completed: tasks.filter(t => t.status === 'completed').length,
            highPriority: tasks.filter(t => t.priority === 'high').length
        };
    },

    async getGlobalStats() {
        const tasks = await this.getAll();
        const users = await usersAPI.getAll();

        return {
            totalTasks: tasks.length,
            totalUsers: users.filter(u => u.role === 'user').length,
            pending: tasks.filter(t => t.status === 'pending').length,
            inProgress: tasks.filter(t => t.status === 'in-progress').length,
            completed: tasks.filter(t => t.status === 'completed').length,
            highPriority: tasks.filter(t => t.priority === 'high').length
        };
    }
};

export const activityAPI = {
    async getAll() {
        const response = await fetch(`${API_URL}/activity?_sort=-createdAt&_limit=10`);
        return handleResponse(response);
    },

    async log(userId, userName, action, details = '') {
        const activityItem = {
            userId,
            userName,
            action,
            details,
            createdAt: new Date().toISOString()
        };
        const response = await fetch(`${API_URL}/activity`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(activityItem)
        });
        return handleResponse(response);
    }
};

export const sessionAPI = {
    save(user) {
        localStorage.setItem('session', JSON.stringify({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar: user.avatar || null
        }));
    },

    get() {
        const session = localStorage.getItem('session');
        return session ? JSON.parse(session) : null;
    },
    clear() {
        localStorage.removeItem('session');
    },

    isActive() {
        return this.get() !== null;
    },

    isAdmin() {
        const session = this.get();
        return session && session.role === 'admin';
    },
    isUser() {
        const session = this.get();
        return session && session.role === 'user';
    }
};
