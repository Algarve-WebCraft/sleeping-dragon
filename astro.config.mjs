// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  i18n: {
    defaultLocale: "en",
    locales: ["en", "pt"],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale: "en", locales: { en: "en-GB", pt: "pt-PT" } },
      filter: (page) => !/\/(thanks|pt\/obrigado)\/?$/.test(page),
    }),
  ],
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Grenze Gotisch",
      cssVariable: "--ff-grenze-gotisch",
      weights: [600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Grenze",
      cssVariable: "--ff-grenze",
      weights: [500, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Alegreya Sans",
      cssVariable: "--ff-alegreya-sans",
      weights: [400, 500, 700],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Alegreya Sans",
      cssVariable: "--ff-alegreya-sans",
      weights: [400],
      styles: ["italic"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
  ],
});
