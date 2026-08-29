/**
 * Pure month-grid calculation for the calendar view. No DOM here —
 * app.js takes the returned structure and renders it.
 */
const Calendar = (() => {
  let current = startOfMonth(new Date());

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function startOfMonth(d) {
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }

  function addMonths(d, delta) {
    return new Date(d.getFullYear(), d.getMonth() + delta, 1);
  }

  function localDateStr(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /**
   * Build a 6-week grid for the given month, attaching each day's
   * tasks from a { "YYYY-MM-DD": Task[] } map.
   */
  function build(monthDate, tasksByDate) {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay(); // 0 = Sunday
    const cursor = new Date(year, month, 1 - startOffset);
    const todayStr = localDateStr(new Date());

    const weeks = [];
    for (let w = 0; w < 6; w++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = localDateStr(cursor);
        week.push({
          date: new Date(cursor),
          dateStr,
          dayNumber: cursor.getDate(),
          inMonth: cursor.getMonth() === month,
          isToday: dateStr === todayStr,
          tasks: tasksByDate[dateStr] || [],
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }

    const label = monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    return { label, weeks };
  }

  function next() {
    current = addMonths(current, 1);
    return current;
  }

  function prev() {
    current = addMonths(current, -1);
    return current;
  }

  function goToday() {
    current = startOfMonth(new Date());
    return current;
  }

  function getCurrent() {
    return current;
  }

  return { build, next, prev, goToday, getCurrent, localDateStr };
})();
