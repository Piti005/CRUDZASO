# CRUDZASO

A web-based task management application designed for academic environments.

## Features

- User authentication (Login/Register)
- Task management (Create, Read, Update, Delete)
- Dashboard overview with statistics
- Kanban board view
- Admin panel for managing users and system-wide tasks
- Responsive design with dark/light mode

## Setup and Usage

1. Start the mock backend server:
   ```bash
   npx json-server --watch api/db.json --port 3000
   ```

2. Start the frontend server:
   ```bash
   python3 -m http.server 8000
   ```

3. Open your browser and navigate to:
   http://localhost:8000

## Technologies

- HTML5
- CSS3
- JavaScript (Vanilla)
- JSON Server
