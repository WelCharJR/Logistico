// Reorganiza src/projects/logistica/ em app/domain/scene/ui/styles/dev.
// Uso: node scripts/reorganize.mjs          (simulação)
//      node scripts/reorganize.mjs --apply  (git mv + reescrita das importações)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import path from "node:path/posix";
import { resolve as nativeResolve } from "node:path";
import { fileURLToPath } from "node:url";

const P = "src/projects/logistica/";

// pasta de destino -> arquivos de origem (relativos a P, testes acompanham o código)
const TABLE = {
  "app/": ["App.jsx"],
  "domain/": ["constants.js"],
  "domain/hangar/": ["data/layout.js", "scene/hallSize.js", "scene/placement.js", "scene/stationLayout.js"],
  "domain/stations/": ["data/stationStatus.js"],
  "domain/stock/": ["data/stock.js", "data/inventoryGroups.js"],
  "domain/search/": ["data/searchMemory.js"],
  "domain/history/": ["data/history.js"],
  "domain/demo/": ["data/demoAreas.js", "data/demoContents.js"],
  "dev/": ["data/worstCase.js", "components/DevDataToggle.jsx"],
  "scene/core/": ["scene/theme.js", "scene/cameraFlight.js", "scene/orbitMomentum.js", "scene/dayNight.js", "scene/occlusion.js"],
  "scene/motion/": ["scene/hoverMotion.js", "scene/liftMotion.js", "scene/pinMotion.js", "scene/stageSweep.js"],
  "scene/nav/": ["scene/route.js", "scene/buildNavigator.js"],
  "scene/hangar/": [
    "hooks/useHangarScene.js", "scene/buildHall.js", "scene/buildProps.js", "scene/buildKanban.js", "scene/binModel.js",
    "scene/rackLod.js", "scene/buildStation.js", "scene/buildAreaDecor.js", "scene/buildDrawn.js", "scene/buildFlow.js",
    "scene/buildSupply.js", "scene/buildWorkers.js", "scene/buildPins.js", "scene/buildDragFx.js", "scene/createHoverFx.js",
    "scene/createPreview.js",
  ],
  "ui/shell/": ["components/TopBar.jsx", "components/ScenePanel.jsx", "components/KpiCards.jsx"],
  "ui/hangar/": [
    "components/DetailCard.jsx", "components/AreaCard.jsx", "components/AreaPresetCard.jsx", "components/HallSizeCard.jsx",
    "components/KanbanModal.jsx", "components/ListCard.jsx", "components/TrackCard.jsx", "components/NavCard.jsx",
  ],
  "ui/inventory/": ["components/InventoryDrawer.jsx"],
  "ui/common/": ["components/HoldButton.jsx"],
};

export const MOVES = {};
for (const [dir, files] of Object.entries(TABLE)) {
  for (const f of files) {
    MOVES[P + f] = P + dir + path.basename(f);
    if (/\.js$/.test(f)) MOVES[P + f.replace(/\.js$/, ".test.js")] = P + dir + path.basename(f).replace(/\.js$/, ".test.js");
  }
}
MOVES[P + "logistica.css"] = P + "styles/index.css";
// Os testes só existem para alguns arquivos: mantém apenas os que o git rastreia.
// (assertClean exige que toda origem esteja rastreada, então filtramos no carregamento.)
function trackedFiles() {
  return new Set(execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 64 << 20 }).split("\n").filter(Boolean));
}
function pruneMoves() {
  let tracked;
  try { tracked = trackedFiles(); } catch { return; }
  for (const k of Object.keys(MOVES)) {
    // só poda entradas de teste inexistentes; origens de código continuam obrigatórias
    if (k.endsWith(".test.js") && !tracked.has(k)) delete MOVES[k];
  }
}
pruneMoves();

export function newPathOf(oldPath) {
  return MOVES[oldPath] ?? oldPath;
}

const SPEC = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.\.?(?:\/[^"'\r\n]*)?)\2/g;

export function rewriteSpecifiers(code, oldFile, newFile) {
  const oldDir = path.dirname(oldFile);
  const newDir = path.dirname(newFile);
  return code.replace(SPEC, (all, lead, q, spec) => {
    const target = path.join(oldDir, spec);
    let rel = path.relative(newDir, newPathOf(target));
    if (!rel.startsWith(".")) rel = "./" + rel;
    return `${lead}${q}${rel}${q}`;
  });
}

export function assertClean(porcelain, tracked) {
  if (porcelain.trim() !== "") {
    throw new Error("Há mudanças pendentes na árvore de trabalho; faça commit ou stash antes de reorganizar:\n" + porcelain);
  }
  const missing = Object.keys(MOVES).filter((o) => !tracked.has(o));
  if (missing.length) {
    throw new Error("Origem não rastreado pelo git (rode git pull / confira a árvore):\n" + missing.join("\n"));
  }
}

const isCode = (f) => /^src\/.*\.(js|jsx|mjs)$/.test(f);

function main() {
  const apply = process.argv.includes("--apply");
  const porcelain = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" });
  const tracked = trackedFiles();
  assertClean(porcelain, tracked);

  const inverse = Object.fromEntries(Object.entries(MOVES).map(([o, n]) => [n, o]));
  for (const [o, n] of Object.entries(MOVES)) console.log(`${apply ? "git mv" : "mover"} ${o} -> ${n}`);

  if (!apply) {
    let count = 0;
    for (const f of tracked) {
      if (!isCode(f)) continue;
      const src = readFileSync(f, "utf8");
      if (rewriteSpecifiers(src, f, newPathOf(f)) !== src) count++;
    }
    console.log(`\n${Object.keys(MOVES).length} movimentos; ${count} arquivos terão importações reescritas. Use --apply para executar.`);
    return;
  }

  for (const [o, n] of Object.entries(MOVES)) {
    mkdirSync(path.dirname(n), { recursive: true });
    execFileSync("git", ["mv", o, n], { stdio: "inherit" });
  }
  let changed = 0;
  for (const f of trackedFiles()) {
    if (!isCode(f)) continue;
    const src = readFileSync(f, "utf8");
    const out = rewriteSpecifiers(src, inverse[f] ?? f, f);
    if (out !== src) { writeFileSync(f, out); changed++; }
  }
  console.log(`\n${Object.keys(MOVES).length} arquivos movidos; ${changed} arquivos com importações reescritas.`);
}

// Só roda como CLI; compara caminhos reais (junctions, OneDrive) e ignora maiúsculas/minúsculas no Windows.
function isCli() {
  if (!process.argv[1]) return false;
  try {
    const norm = (p) => (process.platform === "win32" ? realpathSync(p).toLowerCase() : realpathSync(p));
    return norm(fileURLToPath(import.meta.url)) === norm(nativeResolve(process.argv[1]));
  } catch {
    return false;
  }
}

if (isCli()) main();
