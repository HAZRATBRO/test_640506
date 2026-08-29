/**
 * Password hashing utilities built on the Web Crypto API (PBKDF2-SHA256).
 * Everything runs client-side; only the derived hash + salt are ever stored,
 * never the plaintext password.
 */
const CryptoUtils = (() => {
  const PBKDF2_ITERATIONS = 150000;
  const HASH_BITS = 256;

  function bufToHex(buf) {
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function hexToBuf(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes.buffer;
  }

  function randomSaltHex(byteLength = 16) {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return bufToHex(bytes);
  }

  function randomToken(byteLength = 24) {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return bufToHex(bytes);
  }

  async function deriveHash(password, saltHex, iterations = PBKDF2_ITERATIONS) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveBits"]
    );
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: hexToBuf(saltHex),
        iterations,
        hash: "SHA-256",
      },
      keyMaterial,
      HASH_BITS
    );
    return bufToHex(derivedBits);
  }

  /** Hash a fresh password for a new user, generating a new salt. */
  async function hashNewPassword(password) {
    const salt = randomSaltHex();
    const hash = await deriveHash(password, salt, PBKDF2_ITERATIONS);
    return { salt, hash, iterations: PBKDF2_ITERATIONS };
  }

  /** Verify a password against a stored salt/hash/iterations record. */
  async function verifyPassword(password, record) {
    const candidate = await deriveHash(password, record.salt, record.iterations);
    return timingSafeEqual(candidate, record.hash);
  }

  function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let mismatch = 0;
    for (let i = 0; i < a.length; i++) {
      mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return mismatch === 0;
  }

  return { hashNewPassword, verifyPassword, randomToken };
})();
