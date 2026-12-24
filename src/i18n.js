import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import pt from "./locales/pt.json";
import { importPreferences } from "./preferences";

const htmlLang = (language) => (language.startsWith("en") ? "en" : "pt-BR");

/**
 * Starts i18next with the texts of the shared components (namespace "ui")
 * and the application's own: { pt: { common: {...} }, en: { common: {...} } }.
 * Call once, before rendering.
 */
export function setupI18n(resources = {}) {
  importPreferences();
  i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources: { pt: { ...resources.pt, ui: pt }, en: { ...resources.en, ui: en } },
      fallbackLng: "pt",
      supportedLngs: ["pt", "en"],
      defaultNS: "common",
      ns: ["common", "ui"],
      interpolation: { escapeValue: false },
      detection: {
        order: ["localStorage", "navigator", "htmlTag"],
        caches: ["localStorage"],
        lookupLocalStorage: "site-language",
      },
    });

  if (typeof document !== "undefined") {
    document.documentElement.lang = htmlLang(i18n.resolvedLanguage || i18n.language || "pt");
    i18n.on("languageChanged", (next) => {
      document.documentElement.lang = htmlLang(next);
    });
  }
  return i18n;
}
