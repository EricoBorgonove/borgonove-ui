import { Link } from "react-router-dom";
import { withPreferences } from "./preferences";
import { useUi } from "./uiContext";

/** Link to a page of any application, always in the same tab. */
export function AppLink({ app = "site", to, onClick, children, ...props }) {
  const { app: currentApp, origins } = useUi();
  if (app === currentApp) {
    return <Link to={to} onClick={onClick} {...props}>{children}</Link>;
  }
  const href = `${origins[app]}${to}`;
  return (
    <a
      href={href}
      onClick={(event) => {
        event.currentTarget.href = withPreferences(href);
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </a>
  );
}
