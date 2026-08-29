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
      reminderAt: data.reminderAt || null, // ISO string or null
      reminderFired: false,
      status: "active", // active | done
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
    list[idx].status = list[idx].status === "done" ? "active" : "done";
    list[idx].updatedAt = new Date().toISOString();
    save(list);
    return list[idx];
  }

  function markReminderFired(id) {
    const list = all();
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) return;
    list[idx].reminderFired = true;
    save(list);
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
      // dueDate: tasks without a due date sink to the bottom
      if (!a.dueAt && !b.dueAt) return 0;
      if (!a.dueAt) return 1;
      if (!b.dueAt) return -1;
      return new Date(a.dueAt) - new Date(b.dueAt);
    });

    return list;
  }

  function stats() {
    const list = all();
    const active = list.filter((t) => t.status === "active").length;
    const done = list.filter((t) => t.status === "done").length;
    const overdue = list.filter(
      (t) => t.status === "active" && t.dueAt && new Date(t.dueAt) < new Date()
    ).length;
    return { total: list.length, active, done, overdue };
  }

  return { init, all, create, update, remove, toggleStatus, markReminderFired, query, stats };
})();
