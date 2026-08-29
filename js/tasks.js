/**
 * Task CRUD + filtering/sorting, scoped to the current logged-in user.
 */
const Tasks = (() => {
  const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
  let username = null;

  function init(user) {
    username = user;
  }

  function all() {
    return Storage.getTasks(username);
  }

  function save(list) {
    Storage.saveTasks(username, list);
  }

  function create(data) {
    const list = all();
    const task = {
      id: CryptoUtils.randomToken(8),
      title: data.title.trim(),
      description: (data.description || "").trim(),
      priority: data.priority || "medium",
      category: (data.category || "").trim(),
      dueAt: data.dueAt || null, // ISO string or null
      durationMinutes: data.durationMinutes ?? null, // estimated length of the task
      reminderAt: data.reminderAt || null, // ISO string or null
      reminderFired: false,
      dueSoonNotified: false, // bubble notification sent for "due within the hour"
      overdueNotified: false, // bubble notification sent for "now overdue"
      status: data.status === "done" ? "done" : "active", // active | done
      completedAt: data.status === "done" ? new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    list.push(task);
    save(list);
    return task;
  }

  function update(id, data) {
    const list = all();
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error("Task not found.");
    const existing = list[idx];
    const merged = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    // Reset reminder-fired flag if the reminder time changed.
    if (data.reminderAt !== undefined && data.reminderAt !== existing.reminderAt) {
      merged.reminderFired = false;
    }
    // Reset due-soon/overdue notification flags if the due date changed.
    if (data.dueAt !== undefined && data.dueAt !== existing.dueAt) {
      merged.dueSoonNotified = false;
      merged.overdueNotified = false;
    }
    // Keep completedAt in sync when status changes via the edit form.
    if (data.status !== undefined && data.status !== existing.status) {
      merged.completedAt = data.status === "done" ? new Date().toISOString() : null;
    }
    list[idx] = merged;
    save(list);
    return merged;
  }

  function remove(id) {
    save(all().filter((t) => t.id !== id));
  }

  function toggleStatus(id) {
    const list = all();
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const nowDone = list[idx].status !== "done";
    list[idx].status = nowDone ? "done" : "active";
    list[idx].completedAt = nowDone ? new Date().toISOString() : null;
    list[idx].updatedAt = new Date().toISOString();
    save(list);
    return list[idx];
  }

  function markFlag(id, field) {
    const list = all();
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) return;
    list[idx][field] = true;
    save(list);
  }

  function markReminderFired(id) {
    markFlag(id, "reminderFired");
  }

  function markDueSoonNotified(id) {
    markFlag(id, "dueSoonNotified");
  }

  function markOverdueNotified(id) {
    markFlag(id, "overdueNotified");
  }

  function query({ status = "all", priority = "all", search = "", sort = "dueDate" } = {}) {
    let list = all();

    if (status !== "all") list = list.filter((t) => t.status === status);
    if (priority !== "all") list = list.filter((t) => t.priority === priority);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sort === "priority") {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (sort === "alpha") {
        return a.title.localeCompare(b.title);
      }
      if (sort === "created") {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (sort === "completed") {
        // Most recently completed first; tasks never completed sink to the bottom.
        if (!a.completedAt && !b.completedAt) return 0;
        if (!a.completedAt) return 1;
        if (!b.completedAt) return -1;
        return new Date(b.completedAt) - new Date(a.completedAt);
      }
      // dueDate: tasks without a due date sink to the bottom
      if (!a.dueAt && !b.dueAt) return 0;
      if (!a.dueAt) return 1;
      if (!b.dueAt) return -1;
      return new Date(a.dueAt) - new Date(b.dueAt);
    });

    return list;
  }

  /** Local calendar-day (YYYY-MM-DD) each task's due date falls on, grouped. */
  function groupByDueDate() {
    const map = {};
    all().forEach((t) => {
      if (!t.dueAt) return;
      const d = new Date(t.dueAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      (map[key] = map[key] || []).push(t);
    });
    return map;
  }

  function stats() {
    const list = all();
    const total = list.length;
    const doneList = list.filter((t) => t.status === "done");
    const activeList = list.filter((t) => t.status === "active");
    const done = doneList.length;
    const active = activeList.length;
    const overdue = activeList.filter((t) => t.dueAt && new Date(t.dueAt) < new Date()).length;
    const completionRate = total ? Math.round((done / total) * 100) : 0;

    const turnarounds = doneList
      .filter((t) => t.completedAt && t.createdAt)
      .map((t) => new Date(t.completedAt) - new Date(t.createdAt));
    const avgTurnaroundMs = turnarounds.length
      ? turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length
      : null;

    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const completedThisWeek = doneList.filter(
      (t) => t.completedAt && new Date(t.completedAt) >= weekAgo
    ).length;

    const priorityBreakdown = { high: 0, medium: 0, low: 0 };
    list.forEach((t) => {
      priorityBreakdown[t.priority] = (priorityBreakdown[t.priority] || 0) + 1;
    });

    const durations = list.filter((t) => t.durationMinutes).map((t) => t.durationMinutes);
    const avgDurationMinutes = durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : null;

    return {
      total,
      active,
      done,
      overdue,
      completionRate,
      avgTurnaroundMs,
      completedThisWeek,
      priorityBreakdown,
      avgDurationMinutes,
    };
  }

  return {
    init,
    all,
    create,
    update,
    remove,
    toggleStatus,
    markReminderFired,
    markDueSoonNotified,
    markOverdueNotified,
    query,
    groupByDueDate,
    stats,
  };
})();
