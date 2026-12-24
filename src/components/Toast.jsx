import { useEffect, useEffectEvent, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import "./patterns.css";

const VISIBLE_MS = 8000;

/** One region for the whole page: messages from different forms stack instead of overlapping. */
function region() {
  let element = document.querySelector(".ui-toasts");
  if (!element) {
    element = document.createElement("div");
    element.className = "ui-toasts";
    document.body.append(element);
  }
  return element;
}

function ToastCard({ notice, onClose }) {
  const { t } = useTranslation("ui");
  const { text, tone = "info", pending = false } = notice;
  const [held, setHeld] = useState(false);
  const close = useEffectEvent(onClose);
  const leaves = tone !== "error" && !pending && !held;

  useEffect(() => {
    if (!leaves) return undefined;
    const timer = setTimeout(() => close(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [leaves, text]);

  return (
    <div
      className={`ui-toast ui-toast--${tone}`}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <p role={tone === "error" ? "alert" : "status"}>{text}</p>
      <button type="button" aria-label={t("toast.close")} onClick={onClose}><span aria-hidden="true">×</span></button>
    </div>
  );
}

/**
 * Result of an action, at the side of the screen and in view wherever the page is scrolled.
 * `notice` is null or { text, tone: "info" | "error", pending }. It leaves by itself,
 * except errors and work in progress (`pending`), which stay until closed or replaced.
 */
export default function Toast({ notice, onClose }) {
  if (!notice?.text || typeof document === "undefined") return null;
  return createPortal(<ToastCard notice={notice} onClose={onClose} />, region());
}
