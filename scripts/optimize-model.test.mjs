import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { optimizeArgs } from "./optimize-model.mjs";

test("optimizeArgs usa meshopt e webp", () => {
  assert.deepEqual(optimizeArgs("a.glb", "b.glb"), ["@gltf-transform/cli", "optimize", "a.glb", "b.glb", "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "1024"]);
});

test("sem argumentos mostra o uso e sai com 1", () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("./optimize-model.mjs", import.meta.url))], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Uso: node scripts\/optimize-model\.mjs entrada\.glb saida\.glb/);
});
