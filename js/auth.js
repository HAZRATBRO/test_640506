/**
 * Registration, login, logout and session validation.
 */
const Auth = (() => {
  const SESSION_TTL_REMEMBER_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
  const SESSION_TTL_TAB_MS = 12 * 60 * 60 * 1000; // 12 hours (sessionStorage still caps it)

  async function register({ displayName, username, password }) {
    username = username.trim();
    displayName = displayName.trim();

    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username)) {
      throw new Error("Username must be 3-24 characters (letters, numbers, _ . -).");
    }
    if (!displayName) throw new Error("Please enter a display name.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    if (Storage.getUser(username)) throw new Error("That username is already taken.");

    const { salt, hash, iterations } = await CryptoUtils.hashNewPassword(password);
    Storage.createUser(username, {
      displayName,
      salt,
      hash,
      iterations,
      createdAt: Date.now(),
    });

    return login({ username, password, remember: true });
  }

  async function login({ username, password, remember }) {
    username = username.trim();
    const record = Storage.getUser(username);
    if (!record) throw new Error("Incorrect username or password.");

    const valid = await CryptoUtils.verifyPassword(password, record);
    if (!valid) throw new Error("Incorrect username or password.");

    const now = Date.now();
    const ttl = remember ? SESSION_TTL_REMEMBER_MS : SESSION_TTL_TAB_MS;
    const session = {
      username: username.toLowerCase(),
      displayName: record.displayName,
      token: CryptoUtils.randomToken(),
      createdAt: now,
      expiresAt: now + ttl,
    };
    Storage.setSession(session, remember);
    return session;
  }

  function currentSession() {
    const session = Storage.getSession();
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      Storage.clearSession();
      return null;
    }
    return session;
  }

  function logout() {
    Storage.clearSession();
  }

  return { register, login, logout, currentSession };
})();
