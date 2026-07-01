'use client';

// ── The single entry point for auth transitions (login / logout / re-auth). ──
// Every transition does a HARD navigation (window.location.replace) on purpose:
// a full document request makes the server re-run middleware + the page gates
// with the CURRENT session cookie. A client-side router.push/replace would reuse
// Next's production-only client Router Cache, which can serve a stale pre-login
// (or pre-logout) view and bounce the user to the wrong screen — that is the
// staging "log in → bounced back to /login, a refresh fixes it" bug.
//
// RULE: never cross an auth boundary with router.push / router.replace.
// Use these helpers. Ordinary navigation *between* already-authenticated pages
// may use the Next router as normal.

export const LOGIN_PATH = '/login';
export const APP_HOME = '/dashboard/portfolio';

function csrfToken(): string {
  return document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] ?? '';
}

/** Call after a successful OTP verify (cookies are set) to enter the app. */
export function enterApp(to: string = APP_HOME): void {
  window.location.replace(to);
}

/** Hard redirect to the login screen with no server call — e.g. forced re-auth after a 401. */
export function toLogin(): void {
  window.location.replace(LOGIN_PATH);
}

/** Full sign-out: best-effort server-side revoke (which clears the auth cookies), then to /login. */
export async function signOut(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken() },
    });
  } catch {
    // best-effort: redirect regardless so the user always leaves the app
  }
  toLogin();
}
