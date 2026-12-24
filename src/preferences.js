// Theme, language and cookie consent live in localStorage, which is separate
// for each address. These helpers carry them between the site and the
// certificates app, so the visitor does not notice the change:
// - under borgonove.com, through a cookie valid for all its subdomains;
// - from any other address (borgonove.tech, localhost), through the link.
const SHARED_DOMAIN = "borgonove.com";
const ONE_YEAR = 60 * 60 * 24 * 365;

const PREFERENCES = {
  "site-theme": { param: "tema", values: ["dark", "light"] },
  "site-language": { param: "idioma", values: ["pt", "en"] },
  borgonove_cookie_consent: { param: "cookies", values: ["accepted"] },
};

function isShared(hostname) {
  return hostname === SHARED_DOMAIN || hostname.endsWith(`.${SHARED_DOMAIN}`);
}

function readCookie(key) {
  const prefix = `${key}=`;
  return document.cookie.split("; ").find((item) => item.startsWith(prefix))?.slice(prefix.length) ?? null;
}

/** Call whenever one of the preferences changes. */
export function sharePreference(key, value) {
  if (typeof window === "undefined" || !isShared(window.location.hostname)) return;
  if (!PREFERENCES[key]?.values.includes(value)) return;
  document.cookie = `${key}=${value}; Domain=${SHARED_DOMAIN}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax; Secure`;
}

/** Copies what came in the link or cookie to localStorage. Call before the app reads it. */
export function importPreferences() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  let fromLink = false;
  for (const [key, { param, values }] of Object.entries(PREFERENCES)) {
    const linked = url.searchParams.get(param);
    if (linked !== null && values.includes(linked)) {
      url.searchParams.delete(param);
      fromLink = true;
      window.localStorage.setItem(key, linked);
    } else {
      const saved = readCookie(key);
      if (values.includes(saved)) window.localStorage.setItem(key, saved);
    }
    sharePreference(key, window.localStorage.getItem(key));
  }
  if (fromLink) window.history.replaceState(window.history.state, "", url);
}

/** The address of a page in the other app, with the preferences when no cookie reaches it. */
export function withPreferences(href) {
  const url = new URL(href);
  if (isShared(window.location.hostname) && isShared(url.hostname)) return href;
  for (const [key, { param, values }] of Object.entries(PREFERENCES)) {
    const value = window.localStorage.getItem(key);
    if (values.includes(value)) url.searchParams.set(param, value);
  }
  return url.toString();
}
