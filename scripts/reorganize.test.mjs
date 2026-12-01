import test from "node:test";
import assert from "node:assert/strict";
import { MOVES, newPathOf, rewriteSpecifiers, assertClean } from "./reorganize.mjs";

test("arquivo que mudou de pasta aponta para o vizinho que ficou", () => {
  const out = rewriteSpecifiers('import { a } from "./y.js";\n', "src/a/x.js", "src/b/x.js");
  assert.equal(out, 'import { a } from "../a/y.js";\n');
});
test("os dois mudaram: usa o destino do importado", () => {
  // usa MOVES real: data/stock.js e data/stationStatus.js vão para domain/stock e domain/stations
  const out = rewriteSpecifiers('import { s } from "./stock.js";', "src/projects/logistica/data/stationStatus.js", "src/projects/logistica/domain/stations/stationStatus.js");
  assert.equal(out, 'import { s } from "../stock/stock.js";');
});
test("CSS, export from e import dinâmico", () => {
  const code = 'import "./logistica.css";\nexport { x } from "./scene/theme.js";\nconst m = import("./scene/route.js");';
  const out = rewriteSpecifiers(code, "src/projects/logistica/App.jsx", "src/projects/logistica/app/App.jsx");
  assert.match(out, /import "\.\.\/styles\/index\.css";/);
  assert.match(out, /from "\.\.\/scene\/core\/theme\.js"/);
  assert.match(out, /import\("\.\.\/scene\/nav\/route\.js"\)/);
});
test("pacotes não mudam, CRLF é preservado e não há barra invertida", () => {
  const code = 'import * as THREE from "three";\r\nimport { k } from "./constants.js";\r\n';
  const out = rewriteSpecifiers(code, "src/projects/logistica/App.jsx", "src/projects/logistica/app/App.jsx");
  assert.ok(out.includes('from "three";\r\n'));
  assert.ok(out.includes('from "../domain/constants.js";\r\n'));
  assert.ok(!out.includes("\\"));
});
test("src/App.jsx passa a importar app/App.jsx", () => {
  const out = rewriteSpecifiers('import L from "./projects/logistica/App.jsx";', "src/App.jsx", "src/App.jsx");
  assert.equal(out, 'import L from "./projects/logistica/app/App.jsx";');
});
test("MOVES: destinos únicos e dentro das pastas novas", () => {
  const targets = Object.values(MOVES);
  assert.equal(new Set(targets).size, targets.length);
  assert.equal(newPathOf("src/style.css"), "src/style.css");
  assert.equal(newPathOf("src/projects/logistica/data/stock.js"), "src/projects/logistica/domain/stock/stock.js");
  for (const t of targets) assert.match(t, /^src\/projects\/logistica\/(app|domain|scene\/(core|motion|nav|hangar)|ui\/(shell|hangar|inventory|common)|styles|dev)\//);
});
test("assertClean recusa árvore suja e origem não rastreada", () => {
  const tracked = new Set(Object.keys(MOVES));
  assert.throws(() => assertClean(" M package.json\n", tracked), /mudanças pendentes/);
  assert.throws(() => assertClean("", new Set()), /não rastreado/);
  assert.doesNotThrow(() => assertClean("", tracked));
});
