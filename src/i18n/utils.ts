import { routes, defaultLocale, type Locale, type Page } from "./routes";
import { ui, type UiKey } from "./ui";

export function getLocale(locale: string | undefined): Locale {
  return locale && locale in routes ? (locale as Locale) : defaultLocale;
}

export function getLocalizedPath(locale: Locale, page: Page) {
  const slug = routes[locale][page];
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return slug ? `${prefix}/${slug}/` : `${prefix}/`;
}

export function getCurrentPage(locale: Locale, pathname: string): Page {
  const current = pathname.replace(/\/+$/, "") || "/";
  const pages = Object.keys(routes[locale]) as Page[];

  return pages.find((page) => (getLocalizedPath(locale, page).replace(/\/+$/, "") || "/") === current) ?? "home";
}

export function useTranslations(locale: Locale) {
  return function t(key: UiKey) {
    return ui[locale][key] ?? ui[defaultLocale][key];
  };
}
