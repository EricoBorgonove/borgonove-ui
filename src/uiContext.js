import { createContext, useCallback, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { APPS } from "./apps";
import { withPreferences } from "./preferences";

const identity = (value) => value;

export const UiContext = createContext({
  app: "site",
  origins: APPS,
  translate: identity,
  adminActive: false,
  hidden: [],
  loadSearch: null,
});

export function useUi() {
  return useContext(UiContext);
}

/** Opens a page of any application, from any application. */
export function useAppNavigate() {
  const { app: currentApp, origins } = useUi();
  const navigate = useNavigate();
  return useCallback(
    ({ app = "site", path }) => {
      if (app === currentApp) navigate(path);
      else window.location.assign(withPreferences(`${origins[app]}${path}`));
    },
    [currentApp, origins, navigate],
  );
}
