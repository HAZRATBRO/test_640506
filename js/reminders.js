/**
 * Polls the current user's pending tasks and surfaces bubble (OS-level)
 * notifications — via the Notification API — plus an in-app toast, for:
 *   - explicit "remind me at" times
 *   - a task about to become due (within the "due soon" window)
 *   - a task that has just become overdue
 *
 * Notifications only run while the app is open and a session is active
 * (start()/stop() are wired to login/logout in app.js). The Notification
 * API requires the user to grant permission, which browsers gate behind a
 * user gesture — see the bell control wired in app.js.
 */
const Reminders = (() => {
  const CHECK_INTERVAL_MS = 20000;
  const DUE_SOON_WINDOW_MS = 60 * 60 * 1000; // 1 hour
  const ENABLED_KEY = "tf_notifications_enabled";

  let intervalId = null;
  let onFire = null; // callback() so app.js can re-render after flags change

  // ---------- Permission + user preference ----------
  function getPermission() {
    return typeof Notification !== "undefined" ? Notification.permission : "unsupported";
  }

  async function requestPermission() {
    if (typeof Notification === "undefined") return "unsupported";
    return Notification.requestPermission();
  }

  function isEnabled() {
    const stored = localStorage.getItem(ENABLED_KEY);
    return stored === null ? true : stored === "true";
  }

  function setEnabled(value) {
    localStorage.setItem(ENABLED_KEY, String(!!value));
  }

  // ---------- Polling ----------
  function start(fireCallback) {
    onFire = fireCallback;
    stop();
    check();
    intervalId = setInterval(check, CHECK_INTERVAL_MS);
  }

  function stop() {
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
  }

  function check() {
    const now = new Date();
    const tasks = Tasks.all();
    let changed = false;

    tasks
      .filter((t) => t.status === "active" && t.reminderAt && !t.reminderFired && new Date(t.reminderAt) <= now)
      .forEach((task) => {
        Tasks.markReminderFired(task.id);
        fire(task, `⏰ Reminder: "${task.title}"`, "reminder");
        changed = true;
      });

    tasks
      .filter((t) => t.status === "active" && t.dueAt && !t.overdueNotified && new Date(t.dueAt) < now)
      .forEach((task) => {
        Tasks.markOverdueNotified(task.id);
        fire(task, `⚠️ Overdue: "${task.title}" was due ${formatShort(task.dueAt)}`, "error");
        changed = true;
      });

    tasks
      .filter(
        (t) =>
          t.status === "active" &&
          t.dueAt &&
          !t.dueSoonNotified &&
          !t.overdueNotified &&
          new Date(t.dueAt) > now &&
          new Date(t.dueAt) - now <= DUE_SOON_WINDOW_MS
      )
      .forEach((task) => {
        Tasks.markDueSoonNotified(task.id);
        fire(task, `🔔 Due soon: "${task.title}" — ${formatShort(task.dueAt)}`, "reminder");
        changed = true;
      });

    if (changed && onFire) onFire();
  }

  function formatShort(iso) {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function fire(task, message, toastType) {
    UI.showToast(message, toastType);
    if (isEnabled() && getPermission() === "granted") {
      try {
        new Notification("TaskFlow", { body: message, tag: task.id });
      } catch {
        // `new Notification` can throw on some mobile browsers; the toast already covers it.
      }
    }
  }

  return { start, stop, isEnabled, setEnabled, getPermission, requestPermission };
})();
