import { DirectionProvider } from "@radix-ui/react-direction";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { ensureLanguageFontsLoaded } from "@/lib/font-loading";
import {
  clearTranslationCache,
  collectMutationWork,
  translateTrimmedCached,
  type Dict,
  type Lang,
} from "@/lib/i18n-engine";

export type { Lang };
export const LANG_STORAGE_KEY = "linkme-lang";
export const SUPPORTED_LANGUAGES: ReadonlyArray<{ code: Lang; label: string }> = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "ar", label: "العربية" },
];
const KEY = LANG_STORAGE_KEY;

const dictionaries: Partial<Record<Lang, Dict>> = {};
const loaders: Record<Exclude<Lang, "en">, () => Promise<Dict>> = {
  ar: () => import("./i18n-ar").then((m) => m.AR),
  es: () => import("./i18n-es").then((m) => m.ES),
  fr: () => import("./i18n-fr").then((m) => m.FR),
  de: () => import("./i18n-de").then((m) => m.DE),
};

export async function loadDictionary(lang: Lang) {
  if (lang !== "en") {
    ensureLanguageFontsLoaded(lang);
    if (!dictionaries[lang]) {
      dictionaries[lang] = await loaders[lang]();
      clearTranslationCache(lang);
    }
  }
}

const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const SKIP_SUBTREE_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (s: string) => string };
const LangContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (s) => s });
export const useLanguage = () => useContext(LangContext);

// Original English text for every node we translate, so switching back is exact.
const textOriginals = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Map<string, string>>();
let hasTranslatedAnyNode = false;

// Guard so our own writes don't retrigger the MutationObserver.
let writing = false;
let activeLang: Lang = "en";

function writeSafe(fn: () => void) {
  writing = true;
  try {
    fn();
  } finally {
    writing = false;
  }
}

export function translateStringForLang(src: string, lang: Lang): string | null {
  const prev = activeLang;
  activeLang = lang;
  const out = translateString(src);
  activeLang = prev;
  return out;
}

function translateString(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed || activeLang === "en") return null;
  const dict = dictionaries[activeLang];
  if (!dict) return null;
  const hit = translateTrimmedCached(trimmed, activeLang, dict);
  return hit ? src.replace(trimmed, hit) : null;
}

function isNoTranslateElement(el: Element): boolean {
  return el.getAttribute("translate") === "no" || el.hasAttribute("data-no-i18n");
}

function isInsideNoTranslate(node: Node | null): boolean {
  const el =
    node?.nodeType === Node.ELEMENT_NODE ? (node as Element) : (node?.parentElement ?? null);
  return Boolean(el?.closest('[translate="no"], [data-no-i18n]'));
}

function translateTextNode(node: Text, lang: Lang, checkAncestors = true) {
  if (checkAncestors && isInsideNoTranslate(node)) return;
  const current = node.nodeValue ?? "";
  if (!current.trim() && !textOriginals.has(node)) return;
  const stored = textOriginals.get(node);

  if (lang !== "en") {
    // React may have replaced the text since we last saw it; then the new
    // value is the English source of truth. Compute stored's translation once.
    const storedTranslated = stored !== undefined ? translateString(stored) : null;
    const useStored = stored !== undefined && (current === stored || current === storedTranslated);
    const source = useStored ? stored : current;
    const translated = useStored ? storedTranslated : translateString(source);
    if (translated) {
      textOriginals.set(node, source);
      hasTranslatedAnyNode = true;
      if (current !== translated) {
        writeSafe(() => {
          node.nodeValue = translated;
        });
      }
    }
  } else if (stored !== undefined && current !== stored) {
    writeSafe(() => {
      node.nodeValue = stored;
    });
  }
}

function translateElement(el: Element, lang: Lang, checkAncestors = true) {
  if (SKIP_SUBTREE_TAGS.has(el.tagName)) return;
  if (checkAncestors && isInsideNoTranslate(el)) return;
  for (const attr of ATTRS) {
    const value = el.getAttribute(attr);
    if (value == null) continue;
    let map = attrOriginals.get(el);
    if (lang !== "en") {
      if (!value.trim() && !map?.has(attr)) continue;
      const source = map?.get(attr) ?? value;
      const translated = translateString(source);
      if (translated && value !== translated) {
        if (!map) {
          map = new Map();
          attrOriginals.set(el, map);
        }
        map.set(attr, source);
        hasTranslatedAnyNode = true;
        writeSafe(() => {
          el.setAttribute(attr, translated);
        });
      }
    } else if (map?.has(attr)) {
      const original = map.get(attr);
      if (original === undefined) continue;
      writeSafe(() => {
        el.setAttribute(attr, original);
      });
      map.delete(attr);
    }
  }
}

function translateTree(root: Node, lang: Lang) {
  if (root.nodeType === Node.TEXT_NODE) {
    const parent = root.parentElement;
    if (parent && SKIP_SUBTREE_TAGS.has(parent.tagName)) return;
    translateTextNode(root as Text, lang, true);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;

  if (root.nodeType === Node.ELEMENT_NODE) {
    const rootEl = root as Element;
    if (SKIP_SUBTREE_TAGS.has(rootEl.tagName) || isInsideNoTranslate(rootEl)) return;
    translateElement(rootEl, lang, false);
    if (rootEl.tagName.toLowerCase() === "svg") return;
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (SKIP_SUBTREE_TAGS.has(el.tagName) || isNoTranslateElement(el)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (el.tagName.toLowerCase() === "svg") {
          // Translate svg's own aria-label/title, then prune all child path/shape nodes.
          translateElement(el, lang, false);
          return NodeFilter.FILTER_REJECT;
        }
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      translateTextNode(node as Text, lang, false);
    } else {
      translateElement(node as Element, lang, false);
    }
    node = walker.nextNode();
  }
}

function isDescendantNode(ancestor: Node, descendant: Node): boolean {
  return (
    ancestor.nodeType === Node.ELEMENT_NODE &&
    ancestor !== descendant &&
    ancestor.contains(descendant)
  );
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const requested = useRef<Lang>("en");

  // Switch only once the dictionary has arrived; the last request wins.
  const applyLang = useRef((next: Lang) => {
    requested.current = next;
    loadDictionary(next).then(
      () => {
        if (requested.current === next) setLangState(next);
      },
      (error) => console.warn("Could not load translations", error),
    );
  }).current;

  useEffect(() => {
    const syncFromStorage = () => {
      const saved = localStorage.getItem(KEY);
      if (saved === "en" || saved === "ar" || saved === "es" || saved === "fr" || saved === "de") {
        applyLang(saved);
      }
    };
    syncFromStorage();
    window.addEventListener("storage", syncFromStorage);
    return () => window.removeEventListener("storage", syncFromStorage);
  }, [applyLang]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === "ar" ? "rtl" : "ltr";

    const titleEl = document.head.querySelector("title");
    const syncTitle = (targetLang: Lang) => {
      if (!titleEl) return;
      const node = titleEl.firstChild;
      if (node && node.nodeType === Node.TEXT_NODE) {
        translateTextNode(node as Text, targetLang, false);
      }
    };

    // Skip the English restoration walk on initial mount when nothing was translated yet.
    if (hasTranslatedAnyNode) {
      activeLang = "en";
      translateTree(document.body, "en");
      syncTitle("en");
      if (lang === "en") {
        hasTranslatedAnyNode = false;
      }
    }
    activeLang = lang;
    if (lang === "en") return;

    translateTree(document.body, lang);
    syncTitle(lang);

    const observer = new MutationObserver((mutations) => {
      if (writing) return;
      const work = collectMutationWork(mutations, (node) => node.isConnected, isDescendantNode);
      for (let i = 0; i < work.addedRoots.length; i += 1) {
        translateTree(work.addedRoots[i]!, lang);
      }
      for (let i = 0; i < work.textNodes.length; i += 1) {
        translateTextNode(work.textNodes[i] as Text, lang, true);
      }
      for (let i = 0; i < work.attrElements.length; i += 1) {
        translateElement(work.attrElements[i] as Element, lang, true);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });

    const headObserver = new MutationObserver((mutations) => {
      if (writing) return;
      const activeTitle = document.head.querySelector("title");
      if (!activeTitle) return;
      let touchesTitle = false;
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i]!;
        if (m.target === activeTitle || activeTitle.contains(m.target)) {
          touchesTitle = true;
          break;
        }
        for (let j = 0; j < m.addedNodes.length; j += 1) {
          if (m.addedNodes[j] === activeTitle) {
            touchesTitle = true;
            break;
          }
        }
        if (touchesTitle) break;
      }
      if (touchesTitle) translateTree(activeTitle, lang);
    });
    headObserver.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      headObserver.disconnect();
    };
  }, [lang]);

  const setLang = (l: Lang) => {
    localStorage.setItem(KEY, l);
    applyLang(l);
  };

  const t = (s: string) => {
    if (lang === "en") return s;
    const prev = activeLang;
    activeLang = lang;
    const out = translateString(s) ?? s;
    activeLang = prev;
    return out;
  };

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      <DirectionProvider dir={lang === "ar" ? "rtl" : "ltr"}>{children}</DirectionProvider>
    </LangContext.Provider>
  );
}
