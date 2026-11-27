"use strict";

/* StudyTrack — statyczna wersja demonstracyjna dla GitHub Pages.
   Bez serwera, API i zewnętrznych bibliotek. Dane są przechowywane
   wyłącznie w localStorage przeglądarki, na której otwarto stronę. */

const STORAGE_KEY = "studytrack.github-pages.tasks.v1";
const state = { tasks: [], editingId: null, toastTimer: null };
const el = (id) => document.getElementById(id);

const statusLabels = {
  todo: "Do zrobienia",
  in_progress: "W trakcie",
  done: "Ukończone",
};
const priorityLabels = { low: "Niski", medium: "Średni", high: "Wysoki" };

function localISODate(offset = 0) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createDemoTasks() {
  const entries = [
    ["Powtórzyć kości kończyny górnej", "Anatomia", "Przejrzeć nazwy łacińskie i najważniejsze punkty orientacyjne.", 2, "high", "todo"],
    ["Przygotować notatki z fizjologii", "Fizjologia", "Uporządkować materiał z ostatniego wykładu.", 4, "medium", "in_progress"],
    ["Rozwiązać test z biologii komórki", "Histologia", "Wykonać zestaw pytań kontrolnych.", 1, "high", "todo"],
    ["Przeczytać rozdział o tkance łącznej", "Histologia", "Zwrócić uwagę na rodzaje komórek i włókien.", 6, "low", "todo"],
    ["Uzupełnić fiszki z biochemii", "Biochemia", "Dodać brakujące definicje do zestawu.", -1, "medium", "done"],
    ["Przygotować plan nauki na kolejny tydzień", "Organizacja", "Rozłożyć powtórki na krótkie bloki.", 3, "low", "in_progress"],
  ];
  return entries.map((item, index) => ({
    id: index + 1,
    title: item[0],
    subject: item[1],
    description: item[2],
    due_date: localISODate(item[3]),
    priority: item[4],
    status: item[5],
    created_at: new Date().toISOString(),
  }));
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) {
      state.tasks = createDemoTasks();
      saveTasks();
      return;
    }
    const parsed = JSON.parse(saved);
    state.tasks = Array.isArray(parsed) ? parsed.filter(isValidStoredTask) : createDemoTasks();
  } catch (error) {
    console.warn("Nie udało się odczytać danych StudyTrack:", error);
    state.tasks = createDemoTasks();
    showToast("Nie udało się odczytać zapisanych danych. Wczytano zestaw demonstracyjny.", true);
  }
}

function isValidStoredTask(task) {
  return task && Number.isInteger(task.id) && typeof task.title === "string" &&
    typeof task.subject === "string" && typeof task.description === "string" &&
    ["todo", "in_progress", "done"].includes(task.status) &&
    ["low", "medium", "high"].includes(task.priority);
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
  } catch (error) {
    console.error("Nie udało się zapisać danych StudyTrack:", error);
    showToast("Przeglądarka nie pozwoliła zapisać zmian. Sprawdź dostępne miejsce i ustawienia przeglądarki.", true);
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
  if (Number.isNaN(due.getTime())) return { label: "Nieprawidłowy termin", overdue: false };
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

function normalizeSearch(value) {
  return String(value || "").toLocaleLowerCase("pl-PL").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
}

function getFilteredTasks() {
  const query = normalizeSearch(el("searchInput").value.trim());
  const status = el("statusFilter").value;
  const priority = el("priorityFilter").value;
  return [...state.tasks]
    .filter((task) => status === "all" || task.status === status)
    .filter((task) => priority === "all" || task.priority === priority)
    .filter((task) => !query || normalizeSearch([task.title, task.subject, task.description].join(" ")).includes(query))
    .sort((a, b) => {
      if (a.status === "done" && b.status !== "done") return 1;
      if (a.status !== "done" && b.status === "done") return -1;
      if (!a.due_date && b.due_date) return 1;
      if (a.due_date && !b.due_date) return -1;
      return (a.due_date || "9999").localeCompare(b.due_date || "9999") || b.id - a.id;
    });
}

function getStats() {
  const total = state.tasks.length;
  const todo = state.tasks.filter((task) => task.status === "todo").length;
  const in_progress = state.tasks.filter((task) => task.status === "in_progress").length;
  const done = state.tasks.filter((task) => task.status === "done").length;
  const today = localISODate();
  const overdue = state.tasks.filter((task) => task.status !== "done" && task.due_date && task.due_date < today).length;
  const completion = total ? Math.round((done / total) * 100) : 0;
  const upcoming = state.tasks
    .filter((task) => task.status !== "done" && task.due_date && task.due_date >= today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 4);
  return { total, todo, in_progress, done, overdue, completion, upcoming };
}

function renderStats(stats) {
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
  renderUpcoming(stats.upcoming);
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
      createNode("span", "", due.toLocaleDateString("pl-PL", { month: "short" }).replace(".", ""))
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
  toggle.setAttribute("aria-label", task.status === "done" ? "Oznacz jako niewykonane" : "Oznacz jako ukończone");
  toggle.setAttribute("aria-pressed", String(task.status === "done"));

  const main = createNode("div", "task-main");
  const titleLine = createNode("div", "task-title-line");
  titleLine.append(createNode("span", "task-title", task.title));
  const subtitleText = [task.subject, task.description].filter(Boolean).join(" · ");
  main.append(titleLine, createNode("div", "task-subtitle", subtitleText || "Brak dodatkowych informacji"));

  const meta = createNode("div", "task-meta");
  meta.append(
    createNode("span", `priority-pill priority-${task.priority}`, priorityLabels[task.priority]),
    createNode("span", `status-pill status-${task.status}`, statusLabels[task.status])
  );
  const due = dateStatus(task.due_date, task.status);
  meta.append(createNode("span", `task-date${due.overdue ? " overdue" : ""}`, due.label));

  const actions = createNode("div", "task-actions");
  const edit = createNode("button", "task-action", "✎");
  edit.type = "button"; edit.dataset.action = "edit"; edit.dataset.id = task.id;
  edit.title = "Edytuj zadanie"; edit.setAttribute("aria-label", `Edytuj zadanie: ${task.title}`);
  const remove = createNode("button", "task-action delete", "×");
  remove.type = "button"; remove.dataset.action = "delete"; remove.dataset.id = task.id;
  remove.title = "Usuń zadanie"; remove.setAttribute("aria-label", `Usuń zadanie: ${task.title}`);
  actions.append(edit, remove);
  card.append(toggle, main, meta, actions);
  return card;
}

function renderTasks(tasks) {
  const container = el("taskList");
  container.replaceChildren();
  el("visibleTaskCount").textContent = `${tasks.length} ${pluralizeTasks(tasks.length)}`;
  if (!tasks.length) {
    const hasFilters = Boolean(el("searchInput").value.trim() || el("statusFilter").value !== "all" || el("priorityFilter").value !== "all");
    const empty = createNode("div", "empty-state");
    empty.append(
      createNode("div", "empty-icon", hasFilters ? "⌕" : "✦"),
      createNode("strong", "", hasFilters ? "Nie znaleziono zadań" : "Twój planer jest jeszcze pusty"),
      createNode("p", "", hasFilters ? "Zmień kryteria wyszukiwania lub filtry." : "Dodaj pierwsze zadanie i uporządkuj swoją naukę.")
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

function renderDashboard() {
  renderTasks(getFilteredTasks());
  renderStats(getStats());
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
  saveButton.replaceChildren(document.createTextNode(task ? "Zapisz zmiany " : "Zapisz zadanie "), createNode("span", "", "→"));
  el("taskDialog").showModal();
  el("titleInput").focus();
}

function closeDialog() {
  if (el("taskDialog").open) el("taskDialog").close();
  state.editingId = null;
}

function validatePayload(payload) {
  if (!payload.title) return "Podaj nazwę zadania.";
  if (payload.title.length > 100) return "Nazwa zadania może mieć maksymalnie 100 znaków.";
  if (payload.subject.length > 60) return "Nazwa przedmiotu może mieć maksymalnie 60 znaków.";
  if (payload.description.length > 500) return "Notatka może mieć maksymalnie 500 znaków.";
  if (!Object.hasOwn(priorityLabels, payload.priority)) return "Wybierz prawidłowy priorytet.";
  if (!Object.hasOwn(statusLabels, payload.status)) return "Wybierz prawidłowy status.";
  if (payload.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(payload.due_date)) return "Wybierz prawidłową datę.";
  if (payload.due_date) {
    const date = new Date(`${payload.due_date}T12:00:00`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== payload.due_date) return "Wybrana data nie istnieje.";
  }
  return "";
}

function saveTask(event) {
  event.preventDefault();
  const payload = {
    title: el("titleInput").value.trim(),
    subject: el("subjectInput").value.trim(),
    due_date: el("dueDateInput").value || null,
    priority: el("priorityInput").value,
    status: el("taskStatusInput").value,
    description: el("descriptionInput").value.trim(),
  };
  const error = validatePayload(payload);
  if (error) { el("formError").textContent = error; return; }

  if (state.editingId !== null) {
    const index = state.tasks.findIndex((task) => task.id === state.editingId);
    if (index >= 0) state.tasks[index] = { ...state.tasks[index], ...payload };
    showToast("Zmiany zostały zapisane.");
  } else {
    const nextId = state.tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
    state.tasks.push({ id: nextId, ...payload, created_at: new Date().toISOString() });
    showToast("Dodano nowe zadanie.");
  }
  saveTasks();
  closeDialog();
  renderDashboard();
}

function handleTaskAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const task = state.tasks.find((item) => item.id === Number(button.dataset.id));
  if (!task) return;
  const action = button.dataset.action;
  if (action === "edit") { openDialog(task); return; }
  if (action === "delete" && !window.confirm(`Czy na pewno usunąć zadanie „${task.title}”?`)) return;
  if (action === "toggle") {
    task.status = task.status === "done" ? "todo" : "done";
    showToast(task.status === "done" ? "Zadanie ukończone. Dobra robota!" : "Przywrócono zadanie do planu.");
  } else if (action === "delete") {
    state.tasks = state.tasks.filter((item) => item.id !== task.id);
    showToast("Zadanie zostało usunięte.");
  }
  saveTasks();
  renderDashboard();
}

function init() {
  const now = new Date();
  el("todayLabel").textContent = new Intl.DateTimeFormat("pl-PL", {
    weekday: "short", day: "numeric", month: "long",
  }).format(now);
  el("yearLabel").textContent = now.getFullYear();
  loadTasks();

  el("addTaskButton").addEventListener("click", () => openDialog());
  el("closeDialogButton").addEventListener("click", closeDialog);
  el("cancelDialogButton").addEventListener("click", closeDialog);
  el("taskForm").addEventListener("submit", saveTask);
  el("taskList").addEventListener("click", handleTaskAction);
  el("statusFilter").addEventListener("change", renderDashboard);
  el("priorityFilter").addEventListener("change", renderDashboard);
  el("searchInput").addEventListener("input", renderDashboard);

  el("allTasksLink").addEventListener("click", () => {
    el("statusFilter").value = "all";
    el("priorityFilter").value = "all";
    el("searchInput").value = "";
    renderDashboard();
  });
  el("taskDialog").addEventListener("click", (event) => {
    if (event.target === el("taskDialog")) closeDialog();
  });
  el("taskDialog").addEventListener("close", () => { state.editingId = null; });

  renderDashboard();
}

document.addEventListener("DOMContentLoaded", init, { once: true });
