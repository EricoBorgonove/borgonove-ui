import { Button, Input, Panel, Select } from "../components/Patterns";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import logo from "../assets/logo.webp";
import logoB9 from "../assets/logob9.webp";
import { AppLink } from "../AppLink";
import { NAV_ITEMS } from "../apps";
import { sharePreference } from "../preferences";
import { useAppNavigate, useUi } from "../uiContext";

function normalizeText(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const searchRequests = new Map();

/** The site publishes its search index, so every application searches the same things. */
function fetchSearch(origin, language) {
  const url = `${origin}/busca/${language}.json`;
  if (!searchRequests.has(url)) {
    const request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
    request.catch(() => searchRequests.delete(url));
    searchRequests.set(url, request);
  }
  return searchRequests.get(url);
}

function getInitialTheme() {
  if (typeof window === "undefined") {
    return "dark";
  }
  const savedTheme = window.localStorage.getItem("site-theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }
  return "dark";
}

function ThemeToggle({ theme, onToggle, labels, className = "" }) {
  const isDark = theme === "dark";

  return (
    <Button variant="custom"
      type="button"
      onClick={onToggle}
      className={`relative inline-flex h-9 w-[78px] items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
        isDark ? "bg-black border-black" : "bg-orange-500 border-orange-500"
      } ${className}`}
      aria-label={isDark ? labels.toLight : labels.toDark}
      title={isDark ? labels.light : labels.dark}
    >
      <span
        className={`absolute text-white transition-all duration-300 ${
          isDark ? "left-3" : "right-3"
        }`}
      >
        {isDark ? (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path
              fill="currentColor"
              d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path
              fill="currentColor"
              d="M12 5a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V6a1 1 0 0 1 1-1Zm0 11a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1ZM6 11a1 1 0 1 1 0 2H5a1 1 0 1 1 0-2h1Zm13 0a1 1 0 1 1 0 2h-1a1 1 0 1 1 0-2h1ZM7.05 7.05a1 1 0 0 1 1.41 0l.71.7a1 1 0 0 1-1.41 1.42l-.71-.71a1 1 0 0 1 0-1.41Zm7.78 7.78a1 1 0 0 1 1.41 0l.71.71a1 1 0 0 1-1.41 1.41l-.71-.7a1 1 0 0 1 0-1.42ZM7.76 14.83a1 1 0 0 1 1.41 1.41l-.7.71a1 1 0 0 1-1.42-1.41l.71-.71Zm8.48-8.48a1 1 0 0 1 1.41 1.41l-.7.71a1 1 0 1 1-1.42-1.41l.71-.71ZM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z"
            />
          </svg>
        )}
      </span>
      <span
        className={`absolute h-7 w-7 rounded-full bg-white shadow-[0_3px_12px_rgba(0,0,0,0.35)] transition-all duration-300 ${
          isDark ? "right-1" : "left-1"
        }`}
        aria-hidden="true"
      />
      <span className="sr-only">{isDark ? labels.darkActive : labels.lightActive}</span>
    </Button>
  );
}

function LanguageToggle({ currentLanguage, onChange, label }) {
  return (
    <label className="inline-flex items-center gap-2">
      <span className="sr-only">{label}</span>
      <Select
        aria-label={label}
        value={currentLanguage}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 bg-slate-900/70 border border-slate-700 rounded-xl px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
      >
        <option value="pt">PT</option>
        <option value="en">EN</option>
      </Select>
    </label>
  );
}

export default function Navbar() {
  const { t, i18n } = useTranslation("ui");
  const { app, origins, translate, adminActive, hidden, loadSearch } = useUi();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({ language: "", items: [] });
  const [theme, setTheme] = useState(getInitialTheme);
  const searchContainerRef = useRef(null);
  const mobileSearchContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const goTo = useAppNavigate();
  const location = useLocation();
  const currentLanguage =
    (i18n.resolvedLanguage || i18n.language || "pt").startsWith("en") ? "en" : "pt";
  const navItems = NAV_ITEMS.filter((item) => !hidden.includes(item.key));
  const showAdmin = !hidden.includes("admin");

  // The index is large, so it is loaded the first time the search opens.
  useEffect(() => {
    if (!searchOpen || search.language === currentLanguage) return undefined;
    let active = true;
    (loadSearch ? loadSearch(currentLanguage) : fetchSearch(origins.site, currentLanguage))
      .then((items) => {
        if (active) setSearch({ language: currentLanguage, items });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [searchOpen, search.language, currentLanguage, loadSearch, origins.site]);

  const searchResults = useMemo(() => {
    const normalizedQuery = normalizeText(query.trim());

    if (!normalizedQuery) {
      return [];
    }

    return search.items
      .filter((item) =>
        normalizeText(`${item.title} ${item.subtitle} ${item.keywords}`).includes(normalizedQuery)
      )
      .slice(0, 8);
  }, [query, search.items]);

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
  }

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  function handleLanguageChange(nextLanguage) {
    i18n.changeLanguage(nextLanguage);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("site-language", nextLanguage);
      sharePreference("site-language", nextLanguage);
    }
  }

  function handleNavigate(item) {
    const isHere = (item.app ?? "site") === app && item.path === `${location.pathname}${location.hash}`;
    if (!isHere) goTo(item);
    closeSearch();
    setOpen(false);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();

    if (searchResults.length === 0) {
      return;
    }

    handleNavigate(searchResults[0]);
  }

  function handleCloseMobileMenu() {
    setOpen(false);
  }

  useEffect(() => {
    const isLight = theme === "light";
    document.body.classList.toggle("light-theme", isLight);
    document.documentElement.style.colorScheme = isLight ? "light" : "dark";
    window.localStorage.setItem("site-theme", theme);
    sharePreference("site-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!searchOpen) {
      return;
    }

    searchInputRef.current?.focus();

    function handleOutsideClick(event) {
      const clickedDesktopSearch =
        searchContainerRef.current && searchContainerRef.current.contains(event.target);
      const clickedMobileSearch =
        mobileSearchContainerRef.current && mobileSearchContainerRef.current.contains(event.target);

      if (!clickedDesktopSearch && !clickedMobileSearch) {
        closeSearch();
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        closeSearch();
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [searchOpen]);

  const themeLabels = {
    toLight: t("navbar.theme.toLight"),
    toDark: t("navbar.theme.toDark"),
    light: t("navbar.theme.light"),
    dark: t("navbar.theme.dark"),
    darkActive: t("navbar.theme.darkActive"),
    lightActive: t("navbar.theme.lightActive"),
  };

  return (
    <header className="fixed top-6 left-1/2 -translate-x-1/2 w-[92%] max-w-6xl z-50">
      <Panel as="div" layout="plain" className="rounded-2xl px-4 sm:px-6 xl:px-7 py-3 xl:py-4 flex items-center justify-between gap-3">
        <AppLink to="/" className="inline-flex items-center gap-3 min-w-0 shrink-0">
          <img
            src={theme === "light" ? logoB9 : logo}
            alt="Borgonove Tech"
            width="745"
            height="112"
            className="h-5 sm:h-6 xl:h-7 w-auto max-w-[140px] sm:max-w-[170px] xl:max-w-[190px] object-contain"
          />
          <span className="sr-only">Borgonove.tech</span>
        </AppLink>

        <nav className="hidden xl:flex flex-1 min-w-0 justify-center gap-5 2xl:gap-8 text-sm font-medium">
          <span
            className="text-cyan-300 whitespace-nowrap"
            title={t("navbar.adminArea")}
          >
            {t("navbar.me")}
          </span>
          {navItems.map((item) => (
            <AppLink key={item.key} app={item.app} to={item.path} className="menu-link whitespace-nowrap">
              {t(`navbar.${item.key}`)}
            </AppLink>
          ))}
        </nav>

        <div ref={searchContainerRef} className="hidden xl:flex shrink-0 items-center gap-2 2xl:gap-3 relative">
          {!searchOpen && (
            <Button variant="custom"
              type="button"
              className="border border-slate-700 text-slate-200 px-3 py-2 rounded-xl hover:border-cyan-400 transition whitespace-nowrap"
              aria-label={t("navbar.search.open")}
              onClick={() => setSearchOpen(true)}
            >
              {t("navbar.search.open")}
            </Button>
          )}

          {searchOpen && (
            <form onSubmit={handleSearchSubmit} className="relative w-44 2xl:w-52">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-5 w-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              >
                <path
                  fill="currentColor"
                  d="M10.5 3a7.5 7.5 0 1 1-4.7 13.34l-2.57 2.57a1 1 0 1 1-1.42-1.42l2.57-2.57A7.5 7.5 0 0 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"
                />
              </svg>
              <Input
                ref={searchInputRef}
                type="search"
                placeholder={t("navbar.search.placeholder")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full bg-slate-900/70 border border-slate-700 rounded-xl pl-11 pr-4 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
              />

              {query.trim() && (
                <Panel as="div" layout="plain" className="absolute top-full mt-2 left-0 w-full  rounded-xl p-2 z-50">
                  {searchResults.length > 0 ? (
                    <div className="space-y-1">
                      {searchResults.map((item) => (
                        <Button variant="custom"
                          key={`${item.path}-${item.title}`}
                          type="button"
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800/70 transition"
                          onClick={() => handleNavigate(item)}
                        >
                          <p className="text-sm text-slate-100">{translate(item.title)}</p>
                          <p className="text-xs text-slate-400">{translate(item.subtitle)}</p>
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <p className="px-3 py-2 text-sm text-slate-400">{t("navbar.search.none")}</p>
                  )}
                </Panel>
              )}
            </form>
          )}

          {!searchOpen && (
            <AppLink
              to="/contato"
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-900 px-4 2xl:px-5 py-2 rounded-xl font-semibold transition whitespace-nowrap"
            >
              {t("navbar.contact")}
            </AppLink>
          )}

          <LanguageToggle
            currentLanguage={currentLanguage}
            onChange={handleLanguageChange}
            label={t("navbar.language")}
          />

          {showAdmin && (
          <AppLink
            to="/admin"
            className={`h-9 min-w-9 rounded-xl border border-slate-700 inline-flex items-center justify-center px-3 transition ${
              adminActive
                ? "bg-cyan-500/15 border-cyan-400 text-cyan-300"
                : "text-slate-300 hover:border-cyan-400 hover:text-cyan-300"
            }`}
            title={t("navbar.adminArea")}
            aria-label={t("navbar.adminArea")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <path
                fill="currentColor"
                d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 2.1 6 2.25V11c0 4.1-2.6 8.1-6 9.6-3.4-1.5-6-5.5-6-9.6V6.35L12 4.1ZM9 11a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2h-4a1 1 0 0 1-1-1Z"
              />
            </svg>
          </AppLink>
          )}

          <ThemeToggle theme={theme} onToggle={toggleTheme} labels={themeLabels} />
        </div>

        <Button variant="custom"
          type="button"
          className="xl:hidden text-2xl shrink-0"
          aria-label={t("navbar.menuOpen")}
          onClick={() => setOpen((prev) => !prev)}
        >
          ☰
        </Button>
      </Panel>

      {open && (
        <Panel as="div" layout="plain" className="rounded-2xl mt-3 px-6 py-6 xl:hidden">
          <span className="block py-2 text-cyan-300" title={t("navbar.adminArea")}>
            {t("navbar.me")}
          </span>
          {navItems.map((item) => (
            <AppLink key={item.key} app={item.app} to={item.path} className="block py-2" onClick={handleCloseMobileMenu}>
              {t(`navbar.${item.key}`)}
            </AppLink>
          ))}
          <AppLink
            to="/contato"
            onClick={handleCloseMobileMenu}
            className="mt-2 block w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 px-4 py-2 rounded-xl font-semibold text-center transition"
          >
            {t("navbar.talkToUs")}
          </AppLink>
          {showAdmin && (
          <AppLink
            to="/admin"
            onClick={handleCloseMobileMenu}
            className={`mt-2 w-full border px-3 py-2 rounded-xl inline-flex items-center justify-center gap-2 transition ${
              adminActive
                ? "border-cyan-400 bg-cyan-500/10 text-cyan-300"
                : "border-slate-700 text-slate-200 hover:border-cyan-400"
            }`}
            title={t("navbar.adminArea")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <path
                fill="currentColor"
                d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 2.1 6 2.25V11c0 4.1-2.6 8.1-6 9.6-3.4-1.5-6-5.5-6-9.6V6.35L12 4.1ZM9 11a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2h-4a1 1 0 0 1-1-1Z"
              />
            </svg>
            <span>{t("navbar.adminArea")}</span>
          </AppLink>
          )}
          <div className="mt-2 flex items-center justify-center gap-2">
            <LanguageToggle
              currentLanguage={currentLanguage}
              onChange={handleLanguageChange}
              label={t("navbar.language")}
            />
            <ThemeToggle theme={theme} onToggle={toggleTheme} labels={themeLabels} />
          </div>
          <div ref={mobileSearchContainerRef}>
            <Button variant="custom"
              type="button"
              className="mt-4 w-full border border-slate-700 text-slate-200 px-3 py-2 rounded-xl"
              onClick={() => setSearchOpen((prev) => !prev)}
            >
              {t("navbar.search.open")}
            </Button>
            {searchOpen && (
              <form onSubmit={handleSearchSubmit} className="relative mt-3">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="h-5 w-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                >
                  <path
                    fill="currentColor"
                    d="M10.5 3a7.5 7.5 0 1 1-4.7 13.34l-2.57 2.57a1 1 0 1 1-1.42-1.42l2.57-2.57A7.5 7.5 0 0 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"
                  />
                </svg>
                <Input
                  type="search"
                  placeholder={t("navbar.search.placeholder")}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="w-full bg-slate-900/70 border border-slate-700 rounded-xl pl-11 pr-4 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                />
                {query.trim() && (
                  <Panel as="div" layout="plain" className="mt-2  rounded-xl p-2">
                    {searchResults.length > 0 ? (
                      <div className="space-y-1">
                        {searchResults.map((item) => (
                          <Button variant="custom"
                            key={`mobile-${item.path}-${item.title}`}
                            type="button"
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800/70 transition"
                            onClick={() => handleNavigate(item)}
                          >
                            <p className="text-sm text-slate-100">{translate(item.title)}</p>
                            <p className="text-xs text-slate-400">{translate(item.subtitle)}</p>
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <p className="px-3 py-2 text-sm text-slate-400">{t("navbar.search.none")}</p>
                    )}
                  </Panel>
                )}
              </form>
            )}
          </div>
        </Panel>
      )}
    </header>
  );
}
