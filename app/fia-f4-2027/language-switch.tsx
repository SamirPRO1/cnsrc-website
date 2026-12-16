"use client";

import { useEffect } from "react";

export type SeasonLanguage = "es" | "en";

export function LanguageSwitch({ language, onChange }: { language: SeasonLanguage; onChange: (language: SeasonLanguage) => void }) {
  useEffect(() => {
    const saved = window.localStorage.getItem("fia-f4-2027-language");
    if (saved === "en" || saved === "es") {
      onChange(saved);
    }
  }, [onChange]);

  function choose(nextLanguage: SeasonLanguage) {
    window.localStorage.setItem("fia-f4-2027-language", nextLanguage);
    onChange(nextLanguage);
    document.documentElement.lang = nextLanguage;
  }

  return (
    <div className="f4-language" role="group" aria-label="Language / Idioma">
      <button type="button" onClick={() => choose("es")} aria-label="Español" aria-pressed={language === "es"} title="Español">
        <svg aria-hidden="true" viewBox="0 0 30 20"><rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/></svg>
      </button>
      <span aria-hidden="true">/</span>
      <button type="button" onClick={() => choose("en")} aria-label="English" aria-pressed={language === "en"} title="English">
        <svg aria-hidden="true" viewBox="0 0 60 30"><clipPath id="uk-flag-clip"><path d="M0 0h60v30H0z"/></clipPath><g clipPath="url(#uk-flag-clip)"><path fill="#012169" d="M0 0h60v30H0z"/><path stroke="#fff" strokeWidth="6" d="m0 0 60 30M60 0 0 30"/><path stroke="#C8102E" strokeWidth="2.5" d="m0 0 60 30M60 0 0 30"/><path stroke="#fff" strokeWidth="10" d="M30 0v30M0 15h60"/><path stroke="#C8102E" strokeWidth="6" d="M30 0v30M0 15h60"/></g></svg>
      </button>
    </div>
  );
}
