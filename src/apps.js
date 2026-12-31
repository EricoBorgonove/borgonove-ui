/** Address of each application. A new one (blog) starts here. */
export const APPS = {
  site: "https://www.borgonove.com",
  certificados: "https://certificados.borgonove.com",
  assinador: "https://assinatura.borgonove.com",
};

/**
 * Links of the top bar, in order. `app` says which application has the page:
 * from another one, the link goes to its address in the same tab.
 */
export const NAV_ITEMS = [
  { key: "roadmaps", app: "site", path: "/roadmaps" },
  { key: "blog", app: "site", path: "/blog" },
  { key: "utilities", app: "site", path: "/utilidades" },
  { key: "subjects", app: "site", path: "/disciplinas" },
  { key: "studentArea", app: "certificados", path: "/entrar" },
];
