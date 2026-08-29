/**
 * Thin localStorage-backed persistence layer.
 * Keys:
 *   tf_users            -> { [username]: { displayName, salt, hash, iterations, createdAt } }
 *   tf_session          -> { username, token, createdAt, expiresAt } (localStorage = "remember me")
 *   tf_tasks_<username> -> Task[]
 */
const Storage = (() => {
  const USERS_KEY = "tf_users";
  const SESSION_KEY = "tf_session";

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getUser(username) {
    const users = getUsers();
    return users[username.toLowerCase()] || null;
  }

  function createUser(username, record) {
    const users = getUsers();
    const key = username.toLowerCase();
    if (users[key]) throw new Error("Username already taken.");
    users[key] = record;
    saveUsers(users);
  }

  function setSession(session, persist) {
    const payload = JSON.stringify(session);
    if (persist) {
      localStorage.setItem(SESSION_KEY, payload);
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, payload);
      localStorage.removeItem(SESSION_KEY);
    }
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  function tasksKey(username) {
    return `tf_tasks_${username.toLowerCase()}`;
  }

  function getTasks(username) {
    try {
      return JSON.parse(localStorage.getItem(tasksKey(username))) || [];
    } catch {
      return [];
    }
  }

  function saveTasks(username, tasks) {
    localStorage.setItem(tasksKey(username), JSON.stringify(tasks));
  }

  return {
    getUsers,
    getUser,
    createUser,
    setSession,
    getSession,
    clearSession,
    getTasks,
    saveTasks,
  };
})();
