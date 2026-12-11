export default defineNuxtConfig({
  compatibilityDate: "2026-01-25",
  devtools: { enabled: true },
  modules: [
    "@nuxt/ui",
    "nuxt-icon",
    "@nuxt/fonts",
    "@nuxt/image",
    "@nuxt/content",
    "@nuxthq/studio",
    "@vueuse/nuxt",
    "@nuxtjs/i18n",
    "nuxt-module-feed",
    "@tresjs/nuxt",
    "./modules/og-images",
  ],
  css: ["~/assets/css/main.css", "katex/dist/katex.min.css"],
  ui: {
    icons: ["heroicons", "lucide"],
  },
  app: {
    pageTransition: { name: "page", mode: "out-in" },
    head: {
      htmlAttrs: {
        class: "h-full",
      },
      bodyAttrs: {
        class: "antialiased bg-gray-50 dark:bg-black min-h-screen",
      },
      link: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    },
  },
  content: {
    highlight: { theme: "github-dark" },
    markdown: {
      remarkPlugins: ["remark-math"],
      rehypePlugins: ["rehype-katex"],
    },
  },
  fonts: {
    families: [{ name: "Inter", provider: "google" }],
  },
  i18n: {
    locales: [
      {
        code: "en",
        name: "English",
        file: "en.json",
        iso: "en-US",
      },
      {
        code: "th",
        name: "ไทย",
        file: "th.json",
        iso: "th-TH",
      },
    ],
    defaultLocale: "en",
    lazy: true,
    langDir: "locales",
    strategy: "prefix_and_default",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "i18n_redirected",
      redirectOn: "root",
    },
    vueI18n: "./i18n/i18n.config.ts",
  },
  feed: {
    sources: [
      {
        path: "/feed.xml",
        type: "rss2",
        cacheTime: 60 * 15,
      },
    ],
  },
  nitro: {
    minify: true,
    sourceMap: false,
    prerender: {
      routes: ["/feed.xml"],
    },
  },

  vite: {
    ssr: {
      external: ["three", "@tresjs/core", "manimgx"],
    },
    build: {
      minify: "terser",
      terserOptions: {
        compress: {
          drop_console: true,
        },
      },
    },
  },
});
