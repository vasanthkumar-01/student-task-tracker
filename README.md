# Student Task Tracker

A responsive task-management web application for students, built with Python Flask, SQLite, HTML, CSS and JavaScript. It supports task creation, editing, completion, deletion, search, filtering, priorities, due dates and a live summary dashboard.

## Features

- Add, view, edit and delete tasks
- Mark tasks as pending or completed
- Set High, Medium or Low priority
- Add due dates and highlight overdue tasks
- Search by task title or description
- Filter all, pending and completed tasks
- Dashboard counts update automatically
- SQLite database persists tasks across application restarts

## Requirements

- Python 3.12 or later
- Git
- Docker Desktop (for the container practical)
- VS Code (recommended)

## Run locally on Windows

Open the project folder in VS Code and run in PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

## Run with Docker

Build the image:

```powershell
docker build -t student-task-tracker:v1 .
```

Run the container with a named volume so the SQLite database persists:

```powershell
docker volume create task-tracker-data
docker run -d --name task-tracker -p 5000:5000 -v task-tracker-data:/app/instance student-task-tracker:v1
```

Open http://localhost:5000

Useful commands:

```powershell
docker ps
docker logs task-tracker
docker stop task-tracker
docker rm task-tracker
```

After changing source code, rebuild the image and recreate the container:

```powershell
docker stop task-tracker
docker rm task-tracker
docker build -t student-task-tracker:v2 .
docker run -d --name task-tracker -p 5000:5000 -v task-tracker-data:/app/instance student-task-tracker:v2
```

If port 5000 is already in use, map another host port, for example `-p 5001:5000`, and open http://localhost:5001.

## Git and GitHub

Create an empty GitHub repository named `student-task-tracker`, then run:

```powershell
git init
git add .
git commit -m "Initial Student Task Tracker project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/student-task-tracker.git
git push -u origin main
```

For each meaningful update:

```powershell
git status
git diff
git add .
git commit -m "Describe the update"
git push
```

## Docker Hub (optional)

```powershell
docker login
docker tag student-task-tracker:v2 YOUR-DOCKERHUB-USERNAME/student-task-tracker:v2
docker push YOUR-DOCKERHUB-USERNAME/student-task-tracker:v2
```

## API routes

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/tasks` | List tasks; supports `status` and `search` |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks/<id>` | Edit a task or completion status |
| DELETE | `/api/tasks/<id>` | Delete a task |
| GET | `/api/stats` | Get dashboard totals |

## Notes

- The SQLite database is created automatically in `instance/tasks.db`.
- For Docker, mount `/app/instance` as a volume to preserve data when containers are recreated.
- This is an educational mini-project. The development server is used for the practical demonstration; use a production WSGI server and appropriate deployment configuration for public production hosting.
