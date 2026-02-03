export function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const themeCheckbox = document.getElementById('themeCheckbox');
    const themeLabel = document.getElementById('themeModeLabel');

    if (themeCheckbox) {
        themeCheckbox.checked = savedTheme === 'dark';
        updateThemeText(savedTheme);

        themeCheckbox.addEventListener('change', (e) => {
            const newTheme = e.target.checked ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            updateThemeText(newTheme);
        });
    }
}

function updateThemeText(theme) {
    const themeLabel = document.getElementById('themeModeLabel');
    const switchIcon = document.getElementById('switchIcon');
    if (themeLabel) {
        themeLabel.textContent = theme === 'dark' ? 'DARK MODE' : 'LIGHT MODE';
    }
    if (switchIcon) {
        switchIcon.textContent = theme === 'dark' ? '🌙' : '☀️';
    }
}
