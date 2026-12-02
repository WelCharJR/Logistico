// Gera os GLBs de teste propositalmente ruins em public/models/_test/ (ignorada pelo git e fora do
// build), usados por ?data=factory-models:
//   gigante-torto.glb: caixa de 30 × 10 × 20 com o nó em escala 100, girado 37° e fora do centro;
//   quebrado.glb: os primeiros 60% dos bytes de um GLB válido.
// Uso: node scripts/make-test-models.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { boxGlb } from "./glb.mjs";

const dir = fileURLToPath(new URL("../public/models/_test/", import.meta.url));
mkdirSync(dir, { recursive: true });

const giant = boxGlb({ size: [30, 10, 20], scale: 100, rotationYDeg: 37, translation: [800, 120, -300] });
const valid = boxGlb({ size: [10, 4, 6] });
const files = { "gigante-torto.glb": giant, "quebrado.glb": valid.subarray(0, Math.floor(valid.length * 0.6)) };
for (const [name, data] of Object.entries(files)) {
  writeFileSync(dir + name, data);
  console.log("gravado", "public/models/_test/" + name, data.length, "bytes");
}
