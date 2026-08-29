/**
 * UI glue: screen switching, forms, task rendering, calendar, dashboard,
 * modal, theme, toasts.
 */
const UI = (() => {
  const state = {
    view: "board",
    filters: { status: "all", priority: "all", search: "" },
    sort: "dueDate",
    dayModalDate: null, // "YYYY-MM-DD" while the calendar day panel is open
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
    themeCheckbox: document.getElementById("theme-toggle-checkbox"),
    notifToggle: document.getElementById("notif-toggle"),
    navTabs: document.querySelectorAll(".nav-tab"),
    views: document.querySelectorAll(".view"),

    // Board
    addTaskBtn: document.getElementById("add-task-btn"),
    taskList: document.getElementById("task-list"),
    emptyState: document.getElementById("empty-state"),
    statsRow: document.getElementById("stats-row"),
    sortSelect: document.getElementById("sort-select"),
    searchInput: document.getElementById("search-input"),

    // Calendar
    calendarLabel: document.getElementById("calendar-label"),
    calendarWeekdays: document.getElementById("calendar-weekdays"),
    calendarGrid: document.getElementById("calendar-grid"),
    calPrev: document.getElementById("cal-prev"),
    calNext: document.getElementById("cal-next"),
    calToday: document.getElementById("cal-today"),

    // Pending / Done
    pendingList: document.getElementById("pending-list"),
    pendingEmpty: document.getElementById("pending-empty"),
    doneList: document.getElementById("done-list"),
    doneEmpty: document.getElementById("done-empty"),

    // Dashboard
    statTotal: document.getElementById("stat-total"),
    statActive: document.getElementById("stat-active"),
    statDone: document.getElementById("stat-done"),
    statOverdue: document.getElementById("stat-overdue"),
    statTurnaround: document.getElementById("stat-turnaround"),
    statWeek: document.getElementById("stat-week"),
    statLength: document.getElementById("stat-length"),
    completionRing: document.getElementById("completion-ring"),
    completionRingLabel: document.getElementById("completion-ring-label"),
    priorityBars: document.getElementById("priority-bars"),

    // Task modal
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
    taskDuration: document.getElementById("task-duration"),
    taskReminder: document.getElementById("task-reminder"),
    taskDoneCheckbox: document.getElementById("task-done-checkbox"),
    deleteTaskBtn: document.getElementById("delete-task-btn"),
    cancelTaskBtn: document.getElementById("cancel-task-btn"),

    // Day modal
    dayModal: document.getElementById("day-modal"),
    dayModalTitle: document.getElementById("day-modal-title"),
    dayModalClose: document.getElementById("day-modal-close"),
    dayAddTaskBtn: document.getElementById("day-add-task-btn"),
    dayTaskList: document.getElementById("day-task-list"),
    dayEmptyState: document.getElementById("day-empty-state"),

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
    el.themeCheckbox.checked = theme === "dark";
  }

  function wireThemeSwitch() {
    el.themeCheckbox.addEventListener("change", () => {
      applyTheme(el.themeCheckbox.checked ? "dark" : "light");
    });
  }

  // ---------- Notifications ----------
  function updateNotifIcon() {
    const permission = Reminders.getPermission();
    const enabled = Reminders.isEnabled();
    el.notifToggle.classList.remove("notif-on", "notif-off", "notif-blocked", "notif-prompt");

    if (permission === "unsupported") {
      el.notifToggle.textContent = "🔕";
      el.notifToggle.title = "Notifications are not supported in this browser";
      el.notifToggle.classList.add("notif-blocked");
    } else if (permission === "denied") {
      el.notifToggle.textContent = "🔕";
      el.notifToggle.title = "Notifications are blocked — enable them for this site in your browser settings";
      el.notifToggle.classList.add("notif-blocked");
    } else if (permission === "default") {
      el.notifToggle.textContent = "🔔";
      el.notifToggle.title = "Click to enable bubble notifications for due & pending tasks";
      el.notifToggle.classList.add("notif-prompt");
    } else if (enabled) {
      el.notifToggle.textContent = "🔔";
      el.notifToggle.title = "Notifications are on — click to mute";
      el.notifToggle.classList.add("notif-on");
    } else {
      el.notifToggle.textContent = "🔕";
      el.notifToggle.title = "Notifications are muted — click to turn on";
      el.notifToggle.classList.add("notif-off");
    }
  }

  async function handleNotifToggleClick() {
    const permission = Reminders.getPermission();

    if (permission === "unsupported") {
      showToast("Your browser does not support notifications.", "error");
      return;
    }
    if (permission === "denied") {
      showToast("Notifications are blocked. Enable them for this site in your browser settings.", "error");
      return;
    }
    if (permission === "default") {
      const result = await Reminders.requestPermission();
      if (result === "granted") {
        Reminders.setEnabled(true);
        showToast("Notifications enabled — you'll get bubble alerts for due and pending tasks.", "success");
      } else {
        showToast("Notifications were not enabled.", "info");
      }
      updateNotifIcon();
      return;
    }

    const nowEnabled = !Reminders.isEnabled();
    Reminders.setEnabled(nowEnabled);
    showToast(nowEnabled ? "Notifications turned on." : "Notifications muted.", "info");
    updateNotifIcon();
  }

  function wireNotifToggle() {
    el.notifToggle.addEventListener("click", handleNotifToggleClick);
  }

  // ---------- Formatting helpers ----------
  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function formatDuration(minutes) {
    if (minutes == null) return "";
    if (minutes < 60) return `${minutes}m`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }

  function formatTurnaround(ms) {
    if (ms == null) return "—";
    const totalMinutes = Math.round(ms / 60000);
    if (totalMinutes < 60) return `${totalMinutes}m`;
    const totalHours = Math.floor(totalMinutes / 60);
    const remMinutes = totalMinutes % 60;
    if (totalHours < 24) return remMinutes ? `${totalHours}h ${remMinutes}m` : `${totalHours}h`;
    const days = Math.floor(totalHours / 24);
    const remHours = totalHours % 24;
    return remHours ? `${days}d ${remHours}h` : `${days}d`;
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

  // ---------- App screen / navigation ----------
  function enterApp(session) {
    Tasks.init(session.username);
    el.greeting.textContent = `Hi, ${session.displayName || session.username} 👋`;
    el.authScreen.classList.add("hidden");
    el.appScreen.classList.remove("hidden");
    el.loginForm.reset();
    el.registerForm.reset();
    switchView("board");
    updateNotifIcon();
    if (Reminders.getPermission() === "default") {
      showToast("Tip: turn on 🔔 in the top bar to get bubble notifications for due tasks.", "info");
    }
    Reminders.start(() => renderViewsAfterChange());
  }

  function exitApp() {
    Reminders.stop();
    Auth.logout();
    el.appScreen.classList.add("hidden");
    el.authScreen.classList.remove("hidden");
    switchTab("login");
  }

  function switchView(view) {
    state.view = view;
    el.navTabs.forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    el.views.forEach((v) => v.classList.toggle("hidden", v.id !== `view-${view}`));
    renderActiveView();
  }

  function renderActiveView() {
    if (state.view === "board") renderBoard();
    else if (state.view === "calendar") renderCalendarView();
    else if (state.view === "pending") renderPending();
    else if (state.view === "done") renderDone();
    else if (state.view === "dashboard") renderDashboard();
  }

  /** Call after any create/update/delete/toggle so every visible surface stays in sync. */
  function renderViewsAfterChange() {
    renderActiveView();
    if (state.dayModalDate) renderDayModal();
  }

  function wireAppShell() {
    el.logoutBtn.addEventListener("click", exitApp);
    el.addTaskBtn.addEventListener("click", () => openTaskModal());

    el.navTabs.forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));

    document.querySelectorAll("[data-filter-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-status]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.filters.status = btn.dataset.filterStatus;
        renderBoard();
      });
    });

    document.querySelectorAll("[data-filter-priority]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-filter-priority]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.filters.priority = btn.dataset.filterPriority;
        renderBoard();
      });
    });

    el.sortSelect.addEventListener("change", () => {
      state.sort = el.sortSelect.value;
      renderBoard();
    });

    let searchDebounce;
    el.searchInput.addEventListener("input", () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.filters.search = el.searchInput.value;
        renderBoard();
      }, 150);
    });

    el.calPrev.addEventListener("click", () => {
      Calendar.prev();
      renderCalendarView();
    });
    el.calNext.addEventListener("click", () => {
      Calendar.next();
      renderCalendarView();
    });
    el.calToday.addEventListener("click", () => {
      Calendar.goToday();
      renderCalendarView();
    });
  }

  // ---------- Shared task card ----------
  function buildTaskCard(task) {
    const now = new Date();
    const overdue = task.status === "active" && task.dueAt && new Date(task.dueAt) < now;
    const card = document.createElement("div");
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
      renderViewsAfterChange();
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

    if (task.durationMinutes) {
      const durBadge = document.createElement("span");
      durBadge.className = "badge";
      durBadge.textContent = `⏱ ${formatDuration(task.durationMinutes)}`;
      meta.appendChild(durBadge);
    }

    if (task.reminderAt && task.status === "active" && !task.reminderFired) {
      const remBadge = document.createElement("span");
      remBadge.className = "badge";
      remBadge.textContent = `⏰ ${formatDate(task.reminderAt)}`;
      meta.appendChild(remBadge);
    }

    if (task.status === "done" && task.completedAt) {
      const doneBadge = document.createElement("span");
      doneBadge.className = "badge badge-done";
      doneBadge.textContent = `✅ Done ${formatDate(task.completedAt)}`;
      meta.appendChild(doneBadge);

      if (task.createdAt) {
        const turnBadge = document.createElement("span");
        turnBadge.className = "badge";
        turnBadge.textContent = `⏳ Took ${formatTurnaround(new Date(task.completedAt) - new Date(task.createdAt))}`;
        meta.appendChild(turnBadge);
      }
    }

    card.appendChild(meta);
    card.addEventListener("click", () => openTaskModal(task));
    return card;
  }

  // ---------- Board view ----------
  function renderBoard() {
    const list = Tasks.query({
      status: state.filters.status,
      priority: state.filters.priority,
      search: state.filters.search,
      sort: state.sort,
    });

    el.taskList.innerHTML = "";
    el.emptyState.classList.toggle("hidden", list.length > 0);
    list.forEach((task) => el.taskList.appendChild(buildTaskCard(task)));
    renderStats();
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

  // ---------- Pending / Done views ----------
  function renderPending() {
    const list = Tasks.query({ status: "active", sort: "dueDate" });
    el.pendingList.innerHTML = "";
    list.forEach((task) => el.pendingList.appendChild(buildTaskCard(task)));
    el.pendingEmpty.classList.toggle("hidden", list.length > 0);
  }

  function renderDone() {
    const list = Tasks.query({ status: "done", sort: "completed" });
    el.doneList.innerHTML = "";
    list.forEach((task) => el.doneList.appendChild(buildTaskCard(task)));
    el.doneEmpty.classList.toggle("hidden", list.length > 0);
  }

  // ---------- Calendar view ----------
  function renderWeekdayHeader() {
    el.calendarWeekdays.innerHTML = "";
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((d) => {
      const cell = document.createElement("div");
      cell.className = "cal-weekday";
      cell.textContent = d;
      el.calendarWeekdays.appendChild(cell);
    });
  }

  function renderCalendarView() {
    const grouped = Tasks.groupByDueDate();
    const { label, weeks } = Calendar.build(Calendar.getCurrent(), grouped);
    el.calendarLabel.textContent = label;

    el.calendarGrid.innerHTML = "";
    weeks.flat().forEach((day) => {
      const cell = document.createElement("div");
      cell.className = `cal-day ${day.inMonth ? "" : "cal-day-outside"} ${day.isToday ? "cal-day-today" : ""}`.trim();

      const num = document.createElement("span");
      num.className = "cal-day-number";
      num.textContent = day.dayNumber;
      cell.appendChild(num);

      if (day.tasks.length) {
        const dots = document.createElement("div");
        dots.className = "cal-dots";
        day.tasks.slice(0, 4).forEach((t) => {
          const dot = document.createElement("span");
          dot.className = `cal-dot priority-${t.priority} ${t.status === "done" ? "cal-dot-done" : ""}`.trim();
          dots.appendChild(dot);
        });
        cell.appendChild(dots);
        if (day.tasks.length > 4) {
          const more = document.createElement("span");
          more.className = "cal-more";
          more.textContent = `+${day.tasks.length - 4}`;
          cell.appendChild(more);
        }
      }

      cell.addEventListener("click", () => openDayModal(day.dateStr));
      el.calendarGrid.appendChild(cell);
    });
  }

  function openDayModal(dateStr) {
    state.dayModalDate = dateStr;
    renderDayModal();
    el.dayModal.classList.remove("hidden");
  }

  function closeDayModal() {
    el.dayModal.classList.add("hidden");
    state.dayModalDate = null;
    if (state.view === "calendar") renderCalendarView();
  }

  function renderDayModal() {
    if (!state.dayModalDate) return;
    const dateObj = new Date(`${state.dayModalDate}T00:00:00`);
    el.dayModalTitle.textContent = dateObj.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    const grouped = Tasks.groupByDueDate();
    const tasks = (grouped[state.dayModalDate] || [])
      .slice()
      .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));

    el.dayTaskList.innerHTML = "";
    tasks.forEach((task) => el.dayTaskList.appendChild(buildTaskCard(task)));
    el.dayEmptyState.classList.toggle("hidden", tasks.length > 0);
  }

  function wireDayModal() {
    el.dayModalClose.addEventListener("click", closeDayModal);
    el.dayModal.addEventListener("click", (e) => {
      if (e.target === el.dayModal) closeDayModal();
    });
    el.dayAddTaskBtn.addEventListener("click", () => openTaskModal(null, state.dayModalDate));
  }

  // ---------- Dashboard view ----------
  function renderDashboard() {
    const s = Tasks.stats();
    el.statTotal.textContent = s.total;
    el.statActive.textContent = s.active;
    el.statDone.textContent = s.done;
    el.statOverdue.textContent = s.overdue;
    el.statTurnaround.textContent = s.avgTurnaroundMs != null ? formatTurnaround(s.avgTurnaroundMs) : "—";
    el.statWeek.textContent = s.completedThisWeek;
    el.statLength.textContent = s.avgDurationMinutes != null ? formatDuration(s.avgDurationMinutes) : "—";

    el.completionRing.style.background = `conic-gradient(var(--primary) ${s.completionRate}%, var(--surface-2) 0)`;
    el.completionRingLabel.textContent = `${s.completionRate}%`;

    el.priorityBars.innerHTML = "";
    const b = s.priorityBreakdown;
    const maxCount = Math.max(1, b.high, b.medium, b.low);
    [
      ["high", "🔴 High"],
      ["medium", "🟠 Medium"],
      ["low", "🟢 Low"],
    ].forEach(([key, label]) => {
      const count = b[key];
      const row = document.createElement("div");
      row.className = "priority-bar-row";

      const labelEl = document.createElement("span");
      labelEl.className = "priority-bar-label";
      labelEl.textContent = label;

      const track = document.createElement("div");
      track.className = "priority-bar-track";
      const fill = document.createElement("div");
      fill.className = `priority-bar-fill priority-${key}`;
      fill.style.width = `${(count / maxCount) * 100}%`;
      track.appendChild(fill);

      const countEl = document.createElement("span");
      countEl.className = "priority-bar-count";
      countEl.textContent = count;

      row.appendChild(labelEl);
      row.appendChild(track);
      row.appendChild(countEl);
      el.priorityBars.appendChild(row);
    });
  }

  // ---------- Task modal ----------
  function openTaskModal(task = null, prefillDateStr = null) {
    el.taskForm.reset();
    el.deleteTaskBtn.classList.toggle("hidden", !task);
    if (task) {
      el.modalTitle.textContent = "Edit Task";
      el.taskId.value = task.id;
      el.taskTitle.value = task.title;
      el.taskDesc.value = task.description;
      el.taskPriority.value = task.priority;
      el.taskCategory.value = task.category;
      el.taskDuration.value = task.durationMinutes ?? "";
      el.taskDoneCheckbox.checked = task.status === "done";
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
      el.taskDoneCheckbox.checked = false;
      if (prefillDateStr) el.taskDue.value = prefillDateStr;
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
      const durationMinutes = el.taskDuration.value ? parseInt(el.taskDuration.value, 10) : null;

      const data = {
        title,
        description: el.taskDesc.value,
        priority: el.taskPriority.value,
        category: el.taskCategory.value,
        dueAt,
        durationMinutes,
        reminderAt,
        status: el.taskDoneCheckbox.checked ? "done" : "active",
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
      renderViewsAfterChange();
    });

    el.deleteTaskBtn.addEventListener("click", () => {
      const id = el.taskId.value;
      if (!id) return;
      if (confirm("Delete this task? This cannot be undone.")) {
        Tasks.remove(id);
        showToast("Task deleted", "info");
        closeTaskModal();
        renderViewsAfterChange();
      }
    });
  }

  // ---------- Init ----------
  function init() {
    initTheme();
    wireThemeSwitch();
    wireNotifToggle();
    wirePasswordToggles();
    wireStrengthMeter();
    wireAuthForms();
    wireAppShell();
    wireTaskModal();
    wireDayModal();
    renderWeekdayHeader();

    const session = Auth.currentSession();
    if (session) {
      enterApp(session);
    }
  }

  return { init, showToast };
})();

document.addEventListener("DOMContentLoaded", UI.init);
