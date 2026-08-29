/**
 * UI glue: screen switching, forms, task rendering, modal, theme, toasts.
 */
const UI = (() => {
  const state = {
    filters: { status: "all", priority: "all", search: "" },
    sort: "dueDate",
  };

  // ---------- Elements ----------
  const el = {
    authScreen: document.getElementById("auth-screen"),
    appScreen: document.getElementById("app-screen"),
    loginForm: document.getElementById("login-form"),
    registerForm: document.getElementById("register-form"),
    loginError: document.getElementById("login-error"),
    registerError: document.getElementById("register-error"),
    tabs: document.querySelectorAll(".tab"),
    greeting: document.getElementById("greeting"),
    logoutBtn: document.getElementById("logout-btn"),
    themeToggle: document.getElementById("theme-toggle"),
    addTaskBtn: document.getElementById("add-task-btn"),
    taskList: document.getElementById("task-list"),
    emptyState: document.getElementById("empty-state"),
    statsRow: document.getElementById("stats-row"),
    sortSelect: document.getElementById("sort-select"),
    searchInput: document.getElementById("search-input"),
    modal: document.getElementById("task-modal"),
    modalTitle: document.getElementById("modal-title"),
    taskForm: document.getElementById("task-form"),
    taskId: document.getElementById("task-id"),
    taskTitle: document.getElementById("task-title"),
    taskDesc: document.getElementById("task-desc"),
    taskPriority: document.getElementById("task-priority"),
    taskCategory: document.getElementById("task-category"),
    taskDue: document.getElementById("task-due"),
    taskDueTime: document.getElementById("task-due-time"),
    taskReminder: document.getElementById("task-reminder"),
    deleteTaskBtn: document.getElementById("delete-task-btn"),
    cancelTaskBtn: document.getElementById("cancel-task-btn"),
    toastContainer: document.getElementById("toast-container"),
  };

  // ---------- Toasts ----------
  function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
  }

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem("tf_theme");
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const theme = saved || (prefersDark ? "dark" : "light");
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("tf_theme", theme);
    el.themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(current === "dark" ? "light" : "dark");
  }

  // ---------- Auth screen ----------
  function switchTab(tabName) {
    el.tabs.forEach((t) => {
      const active = t.dataset.tab === tabName;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    el.loginForm.classList.toggle("hidden", tabName !== "login");
    el.registerForm.classList.toggle("hidden", tabName !== "register");
    el.loginError.textContent = "";
    el.registerError.textContent = "";
  }

  function wirePasswordToggles() {
    document.querySelectorAll(".toggle-pw").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.target);
        const isPw = input.type === "password";
        input.type = isPw ? "text" : "password";
        btn.textContent = isPw ? "🙈" : "👁";
      });
    });
  }

  function wireStrengthMeter() {
    const input = document.getElementById("reg-password");
    const bar = document.getElementById("strength-bar");
    const hint = document.getElementById("strength-hint");
    input.addEventListener("input", () => {
      const { score, label } = passwordStrength(input.value);
      bar.style.width = `${score}%`;
      bar.style.background = score < 40 ? "var(--danger)" : score < 75 ? "var(--medium)" : "var(--success)";
      hint.textContent = input.value ? label : "Password strength";
    });
  }

  function passwordStrength(pw) {
    let score = 0;
    if (pw.length >= 8) score += 30;
    if (pw.length >= 12) score += 15;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 20;
    if (/\d/.test(pw)) score += 15;
    if (/[^a-zA-Z0-9]/.test(pw)) score += 20;
    score = Math.min(score, 100);
    const label = score < 40 ? "Weak" : score < 75 ? "Okay" : "Strong";
    return { score, label };
  }

  function wireAuthForms() {
    el.tabs.forEach((tab) => tab.addEventListener("click", () => switchTab(tab.dataset.tab)));

    el.loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      el.loginError.textContent = "";
      const username = document.getElementById("login-username").value;
      const password = document.getElementById("login-password").value;
      const remember = document.getElementById("remember-me").checked;
      try {
        const session = await Auth.login({ username, password, remember });
        enterApp(session);
      } catch (err) {
        el.loginError.textContent = err.message;
      }
    });

    el.registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      el.registerError.textContent = "";
      const displayName = document.getElementById("reg-name").value;
      const username = document.getElementById("reg-username").value;
      const password = document.getElementById("reg-password").value;
      const password2 = document.getElementById("reg-password2").value;
      if (password !== password2) {
        el.registerError.textContent = "Passwords do not match.";
        return;
      }
      try {
        const session = await Auth.register({ displayName, username, password });
        showToast("Account created — welcome to TaskFlow!", "success");
        enterApp(session);
      } catch (err) {
        el.registerError.textContent = err.message;
      }
    });
  }

  // ---------- App screen ----------
  function enterApp(session) {
    Tasks.init(session.username);
    el.greeting.textContent = `Hi, ${session.displayName || session.username} 👋`;
    el.authScreen.classList.add("hidden");
    el.appScreen.classList.remove("hidden");
    el.loginForm.reset();
    el.registerForm.reset();
    renderTasks();
    Reminders.start(() => renderTasks());
  }

  function exitApp() {
    Reminders.stop();
    Auth.logout();
    el.appScreen.classList.add("hidden");
    el.authScreen.classList.remove("hidden");
    switchTab("login");
  }

  function wireAppShell() {
    el.logoutBtn.addEventListener("click", exitApp);
    el.themeToggle.addEventListener("click", toggleTheme);
    el.addTaskBtn.addEventListener("click", () => openTaskModal());

    document.querySelectorAll("[data-filter-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-status]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.filters.status = btn.dataset.filterStatus;
        renderTasks();
      });
    });

    document.querySelectorAll("[data-filter-priority]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-priority]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.filters.priority = btn.dataset.filterPriority;
        renderTasks();
      });
    });

    el.sortSelect.addEventListener("change", () => {
      state.sort = el.sortSelect.value;
      renderTasks();
    });

    let searchDebounce;
    el.searchInput.addEventListener("input", () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.filters.search = el.searchInput.value;
        renderTasks();
      }, 150);
    });
  }

  // ---------- Task modal ----------
  function openTaskModal(task = null) {
    el.taskForm.reset();
    el.deleteTaskBtn.classList.toggle("hidden", !task);
    if (task) {
      el.modalTitle.textContent = "Edit Task";
      el.taskId.value = task.id;
      el.taskTitle.value = task.title;
      el.taskDesc.value = task.description;
      el.taskPriority.value = task.priority;
      el.taskCategory.value = task.category;
      if (task.dueAt) {
        const d = new Date(task.dueAt);
        el.taskDue.value = toDateInputValue(d);
        el.taskDueTime.value = toTimeInputValue(d);
      }
      if (task.reminderAt) {
        el.taskReminder.value = toDateTimeLocalValue(new Date(task.reminderAt));
      }
    } else {
      el.modalTitle.textContent = "New Task";
      el.taskId.value = "";
    }
    el.modal.classList.remove("hidden");
    el.taskTitle.focus();
  }

  function closeTaskModal() {
    el.modal.classList.add("hidden");
  }

  function toDateInputValue(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function toTimeInputValue(d) {
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  function toDateTimeLocalValue(d) {
    return `${toDateInputValue(d)}T${toTimeInputValue(d)}`;
  }

  function wireTaskModal() {
    el.cancelTaskBtn.addEventListener("click", closeTaskModal);
    el.modal.addEventListener("click", (e) => {
      if (e.target === el.modal) closeTaskModal();
    });

    el.taskForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = el.taskTitle.value.trim();
      if (!title) return;

      let dueAt = null;
      if (el.taskDue.value) {
        const time = el.taskDueTime.value || "23:59";
        dueAt = new Date(`${el.taskDue.value}T${time}`).toISOString();
      }
      const reminderAt = el.taskReminder.value ? new Date(el.taskReminder.value).toISOString() : null;

      const data = {
        title,
        description: el.taskDesc.value,
        priority: el.taskPriority.value,
        category: el.taskCategory.value,
        dueAt,
        reminderAt,
      };

      const id = el.taskId.value;
      if (id) {
        Tasks.update(id, data);
        showToast("Task updated", "success");
      } else {
        Tasks.create(data);
        showToast("Task added", "success");
      }
      closeTaskModal();
      renderTasks();
    });

    el.deleteTaskBtn.addEventListener("click", () => {
      const id = el.taskId.value;
      if (!id) return;
      if (confirm("Delete this task? This cannot be undone.")) {
        Tasks.remove(id);
        showToast("Task deleted", "info");
        closeTaskModal();
        renderTasks();
      }
    });
  }

  // ---------- Rendering ----------
  function renderTasks() {
    const list = Tasks.query({
      status: state.filters.status,
      priority: state.filters.priority,
      search: state.filters.search,
      sort: state.sort,
    });

    el.taskList.innerHTML = "";
    el.emptyState.classList.toggle("hidden", list.length > 0);

    const now = new Date();
    list.forEach((task) => {
      const card = document.createElement("div");
      const overdue = task.status === "active" && task.dueAt && new Date(task.dueAt) < now;
      card.className = `task-card priority-${task.priority} ${task.status === "done" ? "done" : ""} ${overdue ? "overdue" : ""}`.trim();

      const top = document.createElement("div");
      top.className = "task-card-top";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "task-checkbox";
      checkbox.checked = task.status === "done";
      checkbox.title = "Mark complete";
      checkbox.addEventListener("click", (e) => {
        e.stopPropagation();
        Tasks.toggleStatus(task.id);
        renderTasks();
      });

      const titleWrap = document.createElement("div");
      const titleEl = document.createElement("p");
      titleEl.className = "task-title";
      titleEl.textContent = task.title;
      titleWrap.appendChild(titleEl);
      if (task.description) {
        const descEl = document.createElement("p");
        descEl.className = "task-desc";
        descEl.textContent = task.description;
        titleWrap.appendChild(descEl);
      }

      top.appendChild(checkbox);
      top.appendChild(titleWrap);
      card.appendChild(top);

      const meta = document.createElement("div");
      meta.className = "task-meta";

      const priorityBadge = document.createElement("span");
      priorityBadge.className = `badge priority-${task.priority}`;
      priorityBadge.textContent = task.priority[0].toUpperCase() + task.priority.slice(1);
      meta.appendChild(priorityBadge);

      if (task.category) {
        const catBadge = document.createElement("span");
        catBadge.className = "badge";
        catBadge.textContent = task.category;
        meta.appendChild(catBadge);
      }

      if (task.dueAt) {
        const dueBadge = document.createElement("span");
        dueBadge.className = "badge due-badge";
        dueBadge.textContent = `${overdue ? "Overdue: " : "Due "}${formatDate(task.dueAt)}`;
        meta.appendChild(dueBadge);
      }

      if (task.reminderAt && task.status === "active" && !task.reminderFired) {
        const remBadge = document.createElement("span");
        remBadge.className = "badge";
        remBadge.textContent = `⏰ ${formatDate(task.reminderAt)}`;
        meta.appendChild(remBadge);
      }

      card.appendChild(meta);
      card.addEventListener("click", () => openTaskModal(task));
      el.taskList.appendChild(card);
    });

    renderStats();
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function renderStats() {
    const s = Tasks.stats();
    el.statsRow.innerHTML = "";
    const pills = [
      [`${s.total}`, "total"],
      [`${s.active}`, "active"],
      [`${s.done}`, "completed"],
      [`${s.overdue}`, "overdue"],
    ];
    pills.forEach(([value, label]) => {
      const pill = document.createElement("span");
      pill.className = "stat-pill";
      pill.innerHTML = `<b>${value}</b> ${label}`;
      el.statsRow.appendChild(pill);
    });
  }

  function init() {
    initTheme();
    wirePasswordToggles();
    wireStrengthMeter();
    wireAuthForms();
    wireAppShell();
    wireTaskModal();

    const session = Auth.currentSession();
    if (session) {
      enterApp(session);
    }
  }

  return { init, showToast };
})();

document.addEventListener("DOMContentLoaded", UI.init);
