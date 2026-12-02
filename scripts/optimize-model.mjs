// Otimiza um GLB antes de colocá-lo em public/models/: malha comprimida com meshopt (o carregador
// usa o MeshoptDecoder do three) e texturas em WebP de até 1024 px, pelo gltf-transform via npx
// (baixado na hora; sem rede, mostra o erro do npx e sai com 1).
// Uso: node scripts/optimize-model.mjs entrada.glb saida.glb
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const optimizeArgs = (input, output) => ["@gltf-transform/cli", "optimize", input, output, "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "1024"];

function main(argv) {
  const [input, output] = argv;
  if (!input || !output) {
    console.error("Uso: node scripts/optimize-model.mjs entrada.glb saida.glb");
    return 1;
  }
  const r = spawnSync("npx", ["--yes", ...optimizeArgs(input, output)], { stdio: "inherit", shell: process.platform === "win32" });
  if (r.error) console.error(r.error.message);
  return r.status === 0 ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
