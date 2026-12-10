import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const I18nContext = createContext({
  lang: "en",
  isZh: false,
  setLang: () => {},
  toggleLang: () => {},
  tr: (en) => en,
});

function detectInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get("lang") || "").trim().toLowerCase();
    if (q === "zh" || q === "zh-cn" || q === "zh-hans") return "zh";
    if (q === "en") return "en";

    const saved = localStorage.getItem("fu-lang");
    if (saved === "zh" || saved === "en") return saved;

    const nav = (navigator.language || "").toLowerCase();
    if (nav.startsWith("zh")) return "zh";
  } catch {
    // ignore storage/navigation errors
  }
  return "en";
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang);

  useEffect(() => {
    try {
      document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
      localStorage.setItem("fu-lang", lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === "zh" ? "zh" : "en");
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "zh" ? "en" : "zh"));
  }, []);

  const tr = useCallback(
    (en, zh) => (lang === "zh" ? zh : en),
    [lang]
  );

  const value = useMemo(
    () => ({ lang, isZh: lang === "zh", setLang, toggleLang, tr }),
    [lang, setLang, toggleLang, tr]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
