import type { Locale } from "./routes";
import { business } from "../data/business.js";

export const languages = {
  en: { name: "English", htmlLang: "en-GB", label: "EN" },
  pt: { name: "Português", htmlLang: "pt-PT", label: "PT" },
};

export const ui = {
  en: {
    "nav.the-day": "The day",
    "nav.included": "What I bring",
    "nav.prices": "Prices",
    "nav.faq": "FAQ",
    "header.skip": "Skip to content",
    "header.home": `${business.name} home`,
    "header.book": "Book a date",
    "header.bookShort": "Book",
    "header.menu": "Menu",
    "header.closeMenu": "Close menu",
    "footer.credit": "Website created by",
  },
  pt: {
    "nav.the-day": "O dia",
    "nav.included": "O que levo",
    "nav.prices": "Preços",
    "nav.faq": "Perguntas",
    "header.skip": "Saltar para o conteúdo",
    "header.home": `${business.name}, página inicial`,
    "header.book": "Marcar uma data",
    "header.bookShort": "Marcar",
    "header.menu": "Menu",
    "header.closeMenu": "Fechar o menu",
    "footer.credit": "Website criado por",
  },
} as const;

export type UiKey = keyof (typeof ui)[Locale];
