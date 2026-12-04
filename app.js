"use strict";

const API = "/api";
const state = {
  tasks: [],
  stats: null,
  editingId: null,
  toastTimer: null,
  dashboardRequestId: 0,
};

const el = (id) => document.getElementById(id);
const statusLabels = {
  todo: "Do zrobienia",
  in_progress: "W trakcie",
  done: "Ukończone",
};
const priorityLabels = { low: "Niski", medium: "Średni", high: "Wysoki" };

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API}${path}`, { ...options, headers });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => ({}))
    : {};

  if (!response.ok) {
    const fieldErrors = data.fields ? Object.values(data.fields).join(" ") : "";
    throw new Error(
      fieldErrors || data.error || "Wystąpił błąd komunikacji z serwerem."
    );
  }
  return data;
}

function setConnection(connected) {
  const status = el("connectionStatus");
  status.classList.toggle("connected", connected);
  status.classList.toggle("offline", !connected);
  const label = status.querySelector(".connection-label");
  if (label) {
    label.textContent = connected ? "Połączono z aplikacją" : "Brak połączenia";
  }
}

function showToast(message, isError = false) {
  const toast = el("toast");
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("show");
  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3200);
}

function createNode(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text ?? "");
  return node;
}

function formatDate(value, options = { day: "numeric", month: "short" }) {
  if (!value) return "Bez terminu";
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "Nieprawidłowy termin";
  return new Intl.DateTimeFormat("pl-PL", options).format(parsed);
}

function dateStatus(value, status) {
  if (!value || status === "done") {
    return { label: value ? formatDate(value) : "Bez terminu", overdue: false };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${value}T00:00:00`);
  if (Number.isNaN(due.getTime())) {
    return { label: "Nieprawidłowy termin", overdue: false };
  }
  if (due < today) return { label: `Po terminie · ${formatDate(value)}`, overdue: true };
  if (due.getTime() === today.getTime()) return { label: "Dzisiaj", overdue: false };
  return { label: formatDate(value), overdue: false };
}

function pluralizeTasks(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return "zadanie";
  if (lastTwo >= 12 && lastTwo <= 14) return "zadań";
  return last >= 2 && last <= 4 ? "zadania" : "zadań";
}

function renderStats(stats) {
  state.stats = stats;
  el("statTotal").textContent = stats.total;
  el("statTodo").textContent = stats.todo;
  el("overdueCaption").textContent = `${stats.overdue} po terminie`;
  el("overdueCaption").classList.toggle("has-overdue", stats.overdue > 0);
  el("statProgress").textContent = stats.in_progress;
  el("statDone").textContent = stats.done;
  el("completionCaption").textContent = `${stats.completion}% ukończenia`;
  el("progressPercent").textContent = `${stats.completion}%`;
  el("progressRing").style.setProperty("--progress", `${stats.completion * 3.6}deg`);
  el("progressMessage").textContent = stats.total
    ? (stats.completion === 100
      ? "Świetna praca! Wszystkie zadania są ukończone."
      : `Masz za sobą ${stats.done} z ${stats.total} zadań. Działaj dalej!`)
    : "Dodaj pierwsze zadanie, aby rozpocząć śledzenie postępów.";
  renderUpcoming(stats.upcoming || []);
}

function renderUpcoming(tasks) {
  const container = el("upcomingList");
  container.replaceChildren();
  if (!tasks.length) {
    container.append(createNode("p", "muted-empty", "Brak nadchodzących terminów."));
    return;
  }

  for (const task of tasks) {
    const item = createNode("div", "upcoming-item");
    const due = new Date(`${task.due_date}T12:00:00`);
    const dateBox = createNode("div", "upcoming-date");
    dateBox.append(
      createNode("strong", "", due.toLocaleDateString("pl-PL", { day: "2-digit" })),
      createNode(
        "span",
        "",
        due.toLocaleDateString("pl-PL", { month: "short" }).replace(".", "")
      )
    );
    const copy = createNode("div", "upcoming-copy");
    copy.append(
      createNode("strong", "", task.title),
      createNode("span", "", task.subject || "Bez przypisanego przedmiotu")
    );
    item.append(dateBox, copy);
    container.append(item);
  }
}

function makeTaskCard(task) {
  const card = createNode("article", `task-item${task.status === "done" ? " is-done" : ""}`);
  const toggle = createNode("button", "task-toggle", "✓");
  toggle.type = "button";
  toggle.dataset.action = "toggle";
  toggle.dataset.id = task.id;
  toggle.setAttribute(
    "aria-label",
    task.status === "done" ? "Oznacz jako niewykonane" : "Oznacz jako ukończone"
  );
  toggle.setAttribute("aria-pressed", String(task.status === "done"));

  const main = createNode("div", "task-main");
  const titleLine = createNode("div", "task-title-line");
  titleLine.append(createNode("span", "task-title", task.title));
  const subtitleText = [task.subject, task.description].filter(Boolean).join(" · ");
  main.append(
    titleLine,
    createNode("div", "task-subtitle", subtitleText || "Brak dodatkowych informacji")
  );

  const meta = createNode("div", "task-meta");
  const priority = createNode(
    "span",
    `priority-pill priority-${task.priority}`,
    priorityLabels[task.priority] || "Nieznany"
  );
  const status = createNode(
    "span",
    `status-pill status-${task.status}`,
    statusLabels[task.status] || "Nieznany"
  );
  const due = dateStatus(task.due_date, task.status);
  const dueNode = createNode("span", `task-date${due.overdue ? " overdue" : ""}`, due.label);
  meta.append(priority, status, dueNode);

  const actions = createNode("div", "task-actions");
  const edit = createNode("button", "task-action", "✎");
  edit.type = "button";
  edit.dataset.action = "edit";
  edit.dataset.id = task.id;
  edit.title = "Edytuj zadanie";
  edit.setAttribute("aria-label", `Edytuj zadanie: ${task.title}`);

  const remove = createNode("button", "task-action delete", "×");
  remove.type = "button";
  remove.dataset.action = "delete";
  remove.dataset.id = task.id;
  remove.title = "Usuń zadanie";
  remove.setAttribute("aria-label", `Usuń zadanie: ${task.title}`);

  actions.append(edit, remove);
  card.append(toggle, main, meta, actions);
  return card;
}

function renderTasks(tasks) {
  state.tasks = tasks;
  const container = el("taskList");
  container.replaceChildren();
  el("visibleTaskCount").textContent = `${tasks.length} ${pluralizeTasks(tasks.length)}`;

  if (!tasks.length) {
    const hasFilters = Boolean(
      el("searchInput").value.trim() ||
      el("statusFilter").value !== "all" ||
      el("priorityFilter").value !== "all"
    );
    const empty = createNode("div", "empty-state");
    empty.append(
      createNode("div", "empty-icon", hasFilters ? "⌕" : "✦"),
      createNode("strong", "", hasFilters ? "Nie znaleziono zadań" : "Twój planer jest jeszcze pusty"),
      createNode(
        "p",
        "",
        hasFilters
          ? "Zmień kryteria wyszukiwania lub filtry."
          : "Dodaj pierwsze zadanie i uporządkuj swoją naukę."
      )
    );
    if (!hasFilters) {
      const add = createNode("button", "primary-button", "＋ Dodaj pierwsze zadanie");
      add.type = "button";
      add.addEventListener("click", () => openDialog());
      empty.append(add);
    }
    container.append(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  tasks.forEach((task) => fragment.append(makeTaskCard(task)));
  container.append(fragment);
}

async function loadDashboard() {
  const requestId = ++state.dashboardRequestId;
  try {
    const params = new URLSearchParams({
      status: el("statusFilter").value,
      priority: el("priorityFilter").value,
      q: el("searchInput").value.trim(),
    });
    const [taskData, stats] = await Promise.all([
      apiRequest(`/tasks?${params.toString()}`),
      apiRequest("/stats"),
    ]);
    // Ignore stale responses when a newer search/filter request has started.
    if (requestId !== state.dashboardRequestId) return;
    setConnection(true);
    renderTasks(taskData.tasks);
    renderStats(stats);
  } catch (error) {
    if (requestId !== state.dashboardRequestId) return;
    setConnection(false);
    const container = el("taskList");
    container.replaceChildren();
    const message = createNode("p", "", error.message);
    const retry = createNode("button", "secondary-button", "Spróbuj ponownie");
    retry.type = "button";
    retry.addEventListener("click", loadDashboard);
    const panel = createNode("div", "error-state");
    panel.append(message, retry);
    container.append(panel);
    showToast(error.message, true);
  }
}

function openDialog(task = null) {
  state.editingId = task ? task.id : null;
  el("taskForm").reset();
  el("formError").textContent = "";
  el("taskId").value = task ? task.id : "";
  el("titleInput").value = task ? task.title : "";
  el("subjectInput").value = task ? task.subject : "";
  el("dueDateInput").value = task ? (task.due_date || "") : "";
  el("priorityInput").value = task ? task.priority : "medium";
  el("taskStatusInput").value = task ? task.status : "todo";
  el("descriptionInput").value = task ? task.description : "";
  el("dialogTitle").textContent = task ? "Edytuj zadanie" : "Dodaj nowe zadanie";

  const saveButton = el("saveTaskButton");
  saveButton.replaceChildren(
    document.createTextNode(task ? "Zapisz zmiany " : "Zapisz zadanie "),
    createNode("span", "", "→")
  );

  el("taskDialog").showModal();
  el("titleInput").focus();
}

function closeDialog() {
  const dialog = el("taskDialog");
  if (dialog.open) dialog.close();
  state.editingId = null;
}

async function saveTask(event) {
  event.preventDefault();
  const button = el("saveTaskButton");
  const payload = {
    title: el("titleInput").value.trim(),
    subject: el("subjectInput").value.trim(),
    due_date: el("dueDateInput").value || null,
    priority: el("priorityInput").value,
    status: el("taskStatusInput").value,
    description: el("descriptionInput").value.trim(),
  };

  button.disabled = true;
  el("formError").textContent = "";
  try {
    if (state.editingId !== null) {
      await apiRequest(`/tasks/${state.editingId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      showToast("Zmiany zostały zapisane.");
    } else {
      await apiRequest("/tasks", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showToast("Dodano nowe zadanie.");
    }
    closeDialog();
    await loadDashboard();
  } catch (error) {
    el("formError").textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function handleTaskAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button || button.disabled) return;
  const task = state.tasks.find((item) => item.id === Number(button.dataset.id));
  if (!task) return;

  const action = button.dataset.action;
  if (action === "edit") {
    openDialog(task);
    return;
  }
  if (action === "delete" && !window.confirm(`Czy na pewno usunąć zadanie „${task.title}”?`)) {
    return;
  }

  button.disabled = true;
  try {
    if (action === "toggle") {
      const nextStatus = task.status === "done" ? "todo" : "done";
      await apiRequest(`/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(
        nextStatus === "done"
          ? "Zadanie ukończone. Dobra robota!"
          : "Przywrócono zadanie do planu."
      );
    } else if (action === "delete") {
      await apiRequest(`/tasks/${task.id}`, { method: "DELETE" });
      showToast("Zadanie zostało usunięte.");
    }
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

function init() {
  const now = new Date();
  el("todayLabel").textContent = new Intl.DateTimeFormat("pl-PL", {
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(now);
  el("yearLabel").textContent = now.getFullYear();

  el("addTaskButton").addEventListener("click", () => openDialog());
  el("closeDialogButton").addEventListener("click", closeDialog);
  el("cancelDialogButton").addEventListener("click", closeDialog);
  el("taskForm").addEventListener("submit", saveTask);
  el("taskList").addEventListener("click", handleTaskAction);
  el("statusFilter").addEventListener("change", loadDashboard);
  el("priorityFilter").addEventListener("change", loadDashboard);

  let searchTimer;
  el("searchInput").addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(loadDashboard, 220);
  });

  el("allTasksLink").addEventListener("click", () => {
    el("statusFilter").value = "all";
    el("priorityFilter").value = "all";
    el("searchInput").value = "";
    loadDashboard();
  });

  el("taskDialog").addEventListener("click", (event) => {
    if (event.target === el("taskDialog")) closeDialog();
  });
  el("taskDialog").addEventListener("close", () => {
    state.editingId = null;
  });

  loadDashboard();
}

document.addEventListener("DOMContentLoaded", init, { once: true });
