# TaskFlow

A responsive, client-side task manager with its own login system — no backend or build step required.

## Features

- **Login / Sign up** with a display name, username, and password
- **Password security**: passwords are never stored in plaintext. Each password is hashed with PBKDF2-SHA256 (150,000 iterations, random per-user salt) using the browser's Web Crypto API, and only the salt + hash are kept in `localStorage`
- **Sessions**: logging in issues a random session token with an expiry; "keep me signed in" persists it in `localStorage` (7 days), otherwise it's kept in `sessionStorage` for the current tab (12 hours)
- **Tasks**: create, edit, delete, and mark tasks complete
- **Priorities**: Low / Medium / High, shown with color-coded badges
- **Due dates & reminders**: set a due date/time and a separate reminder time; reminders surface as an in-app toast and, if permitted, a native browser notification
- **Organization**: filter by status/priority, search, sort by due date/priority/name, category tags
- **Responsive**: works on mobile, tablet, and laptop screens; light/dark theme (auto-detected, toggleable)

## Running it

No build step — it's static HTML/CSS/JS. Serve the folder with any static file server, e.g.:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser. Opening `index.html` directly (`file://`) also works in most browsers, though some browsers restrict `localStorage`/notifications on `file://` — serving it is recommended.

## Notes

- All data (accounts and tasks) lives only in the browser's `localStorage` on the device you're using — it is not synced anywhere. Clearing site data removes it.
- This is a client-only auth model intended for personal/local use, not a substitute for a server-backed authentication system with a real user database.
