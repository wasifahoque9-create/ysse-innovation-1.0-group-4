/**
 * Browser-side JWT token storage helpers.
 *
 * Security limitation: Storing JWTs in localStorage/sessionStorage makes them
 * readable by JavaScript in the same origin (vulnerable to XSS). Never store
 * passwords or signing secrets in browser storage.
 */

const TOKEN_KEY = "learnx_access_token";

export const getStoredToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(TOKEN_KEY) ??
    window.sessionStorage.getItem(TOKEN_KEY)
  );
};

export const setStoredToken = (token: string, remember: boolean): void => {
  if (typeof window === "undefined") return;
  clearStoredToken();
  if (remember) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  }
};

export const clearStoredToken = (): void => {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
};
