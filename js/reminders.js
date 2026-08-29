/**
 * Polls active tasks for due reminders and surfaces them as a toast
 * plus a native browser notification (when permission is granted).
 */
const Reminders = (() => {
  const CHECK_INTERVAL_MS = 20000;
  let intervalId = null;
  let onFire = null; // callback(task) so app.js can re-render

  function start(fireCallback) {
    onFire = fireCallback;
    if (Notification && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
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
    const due = Tasks.all().filter(
      (t) =>
        t.status === "active" &&
        t.reminderAt &&
        !t.reminderFired &&
        new Date(t.reminderAt) <= now
    );

    due.forEach((task) => {
      Tasks.markReminderFired(task.id);
      notify(task);
      if (onFire) onFire(task);
    });
  }

  function notify(task) {
    UI.showToast(`⏰ Reminder: "${task.title}"`, "reminder");
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification("TaskFlow reminder", {
          body: task.title,
          tag: task.id,
        });
      } catch {
        // Notification constructor can throw on some mobile browsers; toast already shown.
      }
    }
  }

  return { start, stop };
})();
