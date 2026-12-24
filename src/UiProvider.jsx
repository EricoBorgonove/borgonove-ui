import { useMemo } from "react";
import { APPS } from "./apps";
import { UiContext } from "./uiContext";

/**
 * What the shared components need to know about the application.
 *
 * - app: its key in APPS ("site", "certificados").
 * - origins: other addresses, for development.
 * - translate: translates texts written in the pages (the site's catalog).
 * - adminActive: highlights the admin button.
 * - hidden: keys of links to leave out ("blog", "admin").
 * - loadSearch(language): items of the search. Without it they come from the
 *   site, which publishes them at /busca/pt.json and /busca/en.json.
 */
export function UiProvider({ app, origins, translate, adminActive = false, hidden, loadSearch = null, children }) {
  const value = useMemo(
    () => ({
      app,
      origins: { ...APPS, ...origins },
      translate: translate ?? ((text) => text),
      adminActive,
      hidden: hidden ?? [],
      loadSearch,
    }),
    [app, origins, translate, adminActive, hidden, loadSearch],
  );
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}
