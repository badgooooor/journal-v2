import { spawnSync } from "node:child_process";
import { defineNuxtModule } from "@nuxt/kit";

function preparing(options: object) {
  return "_prepare" in options && options._prepare === true;
}

export default defineNuxtModule({
  meta: {
    name: "og-images",
  },
  setup(_options, nuxt) {
    const generate = () => {
      if (preparing(nuxt.options)) return;
      const result = spawnSync("node", ["scripts/generate-og.mjs"], {
        cwd: nuxt.options.rootDir,
        stdio: "inherit",
      });
      if (result.error) throw result.error;
      if (result.status !== 0) {
        throw new Error("Open Graph image generation failed");
      }
    };

    if (nuxt.options.dev) {
      nuxt.hook("ready", generate);
    } else {
      nuxt.hook("build:before", generate);
    }
  },
});
