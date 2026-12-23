from datetime import date
from flask import Flask, jsonify, render_template, request
from database import init_db, get_db, close_db

app = Flask(__name__)
app.config["JSON_SORT_KEYS"] = False
app.teardown_appcontext(close_db)

with app.app_context():
    init_db()


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/api/tasks")
def list_tasks():
    status = request.args.get("status", "all")
    search = request.args.get("search", "").strip()
    query = "SELECT * FROM tasks WHERE 1=1"
    params = []

    if status == "pending":
        query += " AND completed = 0"
    elif status == "completed":
        query += " AND completed = 1"

    if search:
        query += " AND (title LIKE ? OR description LIKE ?)"
        params.extend([f"%{search}%", f"%{search}%"])

    query += """
        ORDER BY completed ASC,
        CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,
        CASE WHEN due_date IS NULL OR due_date = '' THEN 1 ELSE 0 END,
        due_date ASC,
        id DESC
    """
    rows = get_db().execute(query, params).fetchall()
    return jsonify([dict(row) for row in rows])


@app.post("/api/tasks")
def create_task():
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    description = str(data.get("description", "")).strip()
    priority = data.get("priority", "Medium")
    due_date = data.get("due_date") or ""

    if not title:
        return jsonify({"error": "Task title is required."}), 400
    if len(title) > 120:
        return jsonify({"error": "Task title must be 120 characters or fewer."}), 400
    if priority not in ("Low", "Medium", "High"):
        return jsonify({"error": "Choose a valid priority."}), 400
    if due_date:
        try:
            date.fromisoformat(due_date)
        except ValueError:
            return jsonify({"error": "Enter a valid due date."}), 400

    db = get_db()
    cursor = db.execute(
        """INSERT INTO tasks (title, description, priority, due_date)
           VALUES (?, ?, ?, ?)""",
        (title, description, priority, due_date),
    )
    db.commit()
    task = db.execute("SELECT * FROM tasks WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return jsonify(dict(task)), 201


@app.patch("/api/tasks/<int:task_id>")
def update_task(task_id):
    data = request.get_json(silent=True) or {}
    db = get_db()
    task = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    if task is None:
        return jsonify({"error": "Task not found."}), 404

    title = str(data.get("title", task["title"])).strip()
    description = str(data.get("description", task["description"])).strip()
    priority = data.get("priority", task["priority"])
    due_date = data.get("due_date", task["due_date"]) or ""
    completed = data.get("completed", task["completed"])

    if not title:
        return jsonify({"error": "Task title is required."}), 400
    if len(title) > 120:
        return jsonify({"error": "Task title must be 120 characters or fewer."}), 400
    if priority not in ("Low", "Medium", "High"):
        return jsonify({"error": "Choose a valid priority."}), 400
    if due_date:
        try:
            date.fromisoformat(due_date)
        except ValueError:
            return jsonify({"error": "Enter a valid due date."}), 400
    if completed not in (0, 1, False, True):
        return jsonify({"error": "Invalid completion status."}), 400

    db.execute(
        """UPDATE tasks
           SET title = ?, description = ?, priority = ?, due_date = ?, completed = ?
           WHERE id = ?""",
        (title, description, priority, due_date, int(completed), task_id),
    )
    db.commit()
    updated = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return jsonify(dict(updated))


@app.delete("/api/tasks/<int:task_id>")
def delete_task(task_id):
    db = get_db()
    cursor = db.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    db.commit()
    if cursor.rowcount == 0:
        return jsonify({"error": "Task not found."}), 404
    return jsonify({"message": "Task deleted successfully."})


@app.get("/api/stats")
def task_stats():
    row = get_db().execute(
        """SELECT COUNT(*) AS total,
                  SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) AS pending,
                  SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS completed
           FROM tasks"""
    ).fetchone()
    return jsonify({
        "total": row["total"] or 0,
        "pending": row["pending"] or 0,
        "completed": row["completed"] or 0,
    })


@app.errorhandler(404)
def not_found(_error):
    return jsonify({"error": "The requested resource was not found."}), 404


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
