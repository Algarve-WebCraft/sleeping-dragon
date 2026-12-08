export const defaultLocale = "en";

export const routes = {
  en: {
    home: "",
    thanks: "thanks",
  },
  pt: {
    home: "",
    thanks: "obrigado",
  },
} as const;

export type Locale = keyof typeof routes;
export type Page = keyof (typeof routes)[typeof defaultLocale];
