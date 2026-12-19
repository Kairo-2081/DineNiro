import React from 'react';
import { BN } from './bn';

/** The two languages DineNiro speaks. English is the source text; Bangla comes from ./bn. */
export type Lang = 'en' | 'bn';

const STORAGE_KEY = 'dn-lang';

function initialLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // Storage can be blocked; fall back to English.
  }
  return 'en';
}

/** The language in use, readable from plain helpers such as date formatting. */
let current: Lang = initialLang();
export const currentLang = () => current;

type Vars = Record<string, string | number>;

/** Looks up the Bangla for an English string and fills in {name} placeholders. */
export function translate(text: string, vars?: Vars, lang: Lang = current) {
  let out = lang === 'bn' ? BN[text] ?? text : text;
  if (import.meta.env.DEV && lang === 'bn' && !(text in BN)) missing(text);
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

const reported = new Set<string>();
function missing(text: string) {
  if (reported.has(text)) return;
  reported.add(text);
  console.warn(`[i18n] No Bangla for: ${JSON.stringify(text)}`);
}

type LangValue = { lang: Lang; setLang: (lang: Lang) => void; t: (text: string, vars?: Vars) => string };
const LangContext = React.createContext<LangValue>({ lang: 'en', setLang: () => {}, t: (s, v) => translate(s, v, 'en') });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setState] = React.useState<Lang>(current);
  const setLang = React.useCallback((next: Lang) => {
    current = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not remembered, but still switched for this visit.
    }
    setState(next);
  }, []);
  React.useEffect(() => {
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }, [lang]);
  const value = React.useMemo<LangValue>(() => ({ lang, setLang, t: (s, v) => translate(s, v, lang) }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  return React.useContext(LangContext);
}

/** The translate function for the language in use. */
export function useT() {
  return React.useContext(LangContext).t;
}

/** The বাংলা / English switch. Each label is written in its own language so anyone can find it. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLang();
  const next: Lang = lang === 'bn' ? 'en' : 'bn';
  return (
    <button
      type="button"
      lang={next}
      className={`lang-switch ${className}`}
      onClick={() => setLang(next)}
      aria-label={next === 'bn' ? 'বাংলায় দেখুন (Switch to Bangla)' : 'Switch to English (ইংরেজিতে দেখুন)'}
    >
      {next === 'bn' ? 'বাংলা' : 'English'}
    </button>
  );
}

/** Fills {name} placeholders in already-translated text with elements, so word order can follow the language. */
export function fill(text: string, parts: Record<string, React.ReactNode>): React.ReactNode {
  return text.split(/(\{\w+\})/).map((piece, i) => {
    const key = /^\{(\w+)\}$/.exec(piece)?.[1];
    return <React.Fragment key={i}>{key && key in parts ? parts[key] : piece}</React.Fragment>;
  });
}
