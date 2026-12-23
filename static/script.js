const state = { filter: "all", search: "", tasks: [] };
const $ = (selector) => document.querySelector(selector);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function formatDate(value) {
  if (!value) return "No due date";
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function isOverdue(value, completed) {
  if (!value || completed) return false;
  const due = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

async function loadTasks() {
  const params = new URLSearchParams({ status: state.filter, search: state.search });
  const [tasks, stats] = await Promise.all([
    api(`/api/tasks?${params}`),
    api("/api/stats")
  ]);
  state.tasks = tasks;
  renderTasks();
  $("#total-count").textContent = stats.total;
  $("#pending-count").textContent = stats.pending;
  $("#completed-count").textContent = stats.completed;
  $("#side-all").textContent = stats.total;
  $("#side-pending").textContent = stats.pending;
  $("#side-completed").textContent = stats.completed;
}

function renderTasks() {
  const list = $("#task-list");
  $("#result-count").textContent = `Showing ${state.tasks.length} ${state.tasks.length === 1 ? "task" : "tasks"}`;
  if (!state.tasks.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">✧</div><strong>No tasks found</strong>${state.search ? "Try a different search." : "Add a task to get your day moving."}</div>`;
    return;
  }
  list.innerHTML = state.tasks.map(task => `
    <article class="task-card ${task.completed ? "is-complete" : ""}">
      <input class="task-check" type="checkbox" aria-label="Mark ${escapeHtml(task.title)} complete" data-action="toggle" data-id="${task.id}" ${task.completed ? "checked" : ""}>
      <div class="task-main">
        <div class="task-title">${escapeHtml(task.title)}</div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
        <div class="task-meta"><span class="priority ${task.priority}">${task.priority} priority</span><span class="due ${isOverdue(task.due_date, task.completed) ? "overdue" : ""}">${isOverdue(task.due_date, task.completed) ? "Overdue · " : ""}${formatDate(task.due_date)}</span></div>
      </div>
      <div class="task-actions"><button class="icon-btn" data-action="edit" data-id="${task.id}" aria-label="Edit task">✎</button><button class="icon-btn" data-action="delete" data-id="${task.id}" aria-label="Delete task">⌫</button></div>
    </article>`).join("");
}

function setFilter(filter) {
  state.filter = filter;
  document.querySelectorAll("[data-filter]").forEach(button => {
    button.classList.toggle("active", button.classList.contains("nav-item") && button.dataset.filter === filter);
    button.classList.toggle("selected", button.classList.contains("filter-pill") && button.dataset.filter === filter);
  });
  loadTasks().catch(error => showToast(error.message));
}

function openModal(task = null) {
  $("#task-form").reset();
  $("#task-id").value = task?.id ?? "";
  $("#task-title").value = task?.title ?? "";
  $("#task-description").value = task?.description ?? "";
  $("#task-priority").value = task?.priority ?? "Medium";
  $("#task-due").value = task?.due_date ?? "";
  $("#modal-title").textContent = task ? "Edit task" : "Add a new task";
  $("#save-task").innerHTML = task ? "Save changes <span>→</span>" : "Add task <span>→</span>";
  $("#modal-backdrop").hidden = false;
  $("#task-title").focus();
}

function closeModal() { $("#modal-backdrop").hidden = true; }

$("#today-label").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
$("#open-modal").addEventListener("click", () => openModal());
$("#close-modal").addEventListener("click", closeModal);
$("#cancel-modal").addEventListener("click", closeModal);
$("#modal-backdrop").addEventListener("click", event => { if (event.target === $("#modal-backdrop")) closeModal(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeModal(); });

document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => setFilter(button.dataset.filter)));

let searchTimer;
$("#search-input").addEventListener("input", event => {
  state.search = event.target.value.trim();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadTasks().catch(error => showToast(error.message)), 220);
});

$("#task-form").addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("#task-id").value;
  const payload = {
    title: $("#task-title").value.trim(),
    description: $("#task-description").value.trim(),
    priority: $("#task-priority").value,
    due_date: $("#task-due").value
  };
  try {
    await api(id ? `/api/tasks/${id}` : "/api/tasks", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    closeModal();
    showToast(id ? "Task updated successfully." : "Task added successfully.");
    await loadTasks();
  } catch (error) { showToast(error.message); }
});

$("#task-list").addEventListener("click", async event => {
  const control = event.target.closest("[data-action]");
  if (!control || control.dataset.action === "toggle") return;
  const id = Number(control.dataset.id);
  const task = state.tasks.find(item => item.id === id);
  if (!task) return;
  try {
    if (control.dataset.action === "edit") openModal(task);
    if (control.dataset.action === "delete") {
      if (!confirm(`Delete "${task.title}"?`)) return;
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      showToast("Task deleted.");
      await loadTasks();
    }
  } catch (error) { showToast(error.message); }
});

$("#task-list").addEventListener("change", async event => {
  const control = event.target.closest('[data-action="toggle"]');
  if (!control) return;
  try {
    await api(`/api/tasks/${control.dataset.id}`, {
      method: "PATCH",
      body: JSON.stringify({ completed: control.checked ? 1 : 0 })
    });
    showToast(control.checked ? "Nice work — task completed!" : "Task moved to pending.");
    await loadTasks();
  } catch (error) { showToast(error.message); }
});

loadTasks().catch(error => {
  $("#task-list").innerHTML = `<div class="empty-state"><strong>Could not load tasks</strong>${escapeHtml(error.message)}</div>`;
});
