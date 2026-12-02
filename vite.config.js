import { readdirSync, rmdirSync, rmSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Os modelos de teste (public/models/_test/, gerados por scripts/make-test-models.mjs) são só de
// desenvolvimento: o Vite copia public/ inteiro, então o build apaga essa pasta do dist no fim.
function dropTestModels() {
  let outDir = "dist";
  return {
    name: "logistico-drop-test-models",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const models = path.join(outDir, "models");
      rmSync(path.join(models, "_test"), { recursive: true, force: true });
      // sem outros modelos, não deixa a pasta vazia no dist
      try {
        if (readdirSync(models).length === 0) rmdirSync(models);
      } catch {}
    },
  };
}

export default defineConfig({ plugins: [react(), dropTestModels()], base: "./" });
