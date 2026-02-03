
import { initTheme as themeInit } from './theme.js';

export const uiHelpers = {
    showAlert(type, message) {
        const existingAlert = document.querySelector('.alert-notification');
        if (existingAlert) existingAlert.remove();

        const alert = document.createElement('div');
        alert.className = `alert-notification alert-${type}`;
        alert.innerHTML = `
            <div class="alert-content">
                <span class="alert-icon">${type === 'success' ? '✅' : '❌'}</span>
                <span class="alert-message">${message}</span>
            </div>
            <div class="alert-progress"></div>
        `;

        document.body.appendChild(alert);

        setTimeout(() => {
            alert.classList.add('fade-out');
            setTimeout(() => alert.remove(), 500);
        }, 4000);
    },

    updateSidebarUser(session) {
        if (!session) return;

        const nameElement = document.getElementById('userNameSide');
        const roleElement = document.getElementById('userRoleSide'); // Optional
        const avatarElement = document.getElementById('userAvatarSmall');
        const placeholder = document.getElementById('sidebarFooterPlaceholder');

        if (nameElement) nameElement.textContent = session.name;
        if (avatarElement) {
            avatarElement.src = session.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(session.name)}&background=random`;
        }

        if (placeholder && !placeholder.innerHTML.trim()) {
            placeholder.innerHTML = `
                <div class="user-mini-profile">
                    <img src="${session.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(session.name)}&background=random`}" 
                         alt="Avatar" class="user-avatar-small" id="userAvatarSmall">
                    <div style="display: flex; flex-direction: column;">
                        <span id="userNameSide" style="font-size: 14px; font-weight: 600;">${session.name}</span>
                        <span style="font-size: 12px; color: var(--text-muted);">${session.role === 'admin' ? 'Administrator' : 'Student'}</span>
                    </div>
                </div>
            `;
        }
    },

    initTheme() {
        themeInit();
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    formatDate(dateString) {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString();
    }
};
