import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const P = path.dirname(fileURLToPath(import.meta.url));

// Arquivos acima de 300 linhas aceitos de propósito (caminho relativo a P -> motivo).
const EXCEPTIONS = {
  "scene/hangar/buildStation.js": "catálogo das estações; dividir por estação na entrega 4",
  "scene/nav/route.js": "algoritmo de rota coeso",
};

const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"'\r\n]+)\1/g;

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// Código de produção: .js/.jsx que não é teste.
const files = walk(P)
  .filter((f) => /\.jsx?$/.test(f) && !/\.test\.jsx?$/.test(f))
  .map((f) => path.relative(P, f).split(path.sep).join("/"));

// Garante que os testes de camada realmente inspecionam arquivos.
const assertHasFiles = (layer) =>
  assert.ok(files.some((f) => layerOf(f) === layer), `nenhum arquivo encontrado em ${layer}/`);

const layerOf = (rel) => rel.split("/")[0];

// Importações de cada arquivo: bare (pacote) ou relativa já resolvida para o caminho relativo a P.
function importsOf(rel) {
  const code = readFileSync(path.join(P, rel), "utf8");
  const list = [];
  for (const m of code.matchAll(SPEC)) {
    const spec = m[2];
    if (spec.startsWith(".")) {
      const target = path.relative(P, path.resolve(P, path.dirname(rel), spec)).split(path.sep).join("/");
      list.push({ spec, relative: true, target });
    } else list.push({ spec, relative: false, target: spec });
  }
  return list;
}

function violations(rule) {
  const bad = [];
  for (const f of files) for (const imp of importsOf(f)) if (rule(f, imp)) bad.push(`${f} -> ${imp.spec}`);
  return bad;
}

test("domain não importa React, Three nem camadas de cima", () => {
  assertHasFiles("domain");
  const bad = violations((f, imp) => {
    if (layerOf(f) !== "domain") return false;
    if (!imp.relative) return /^(react|react-dom|three|lucide-react)(\/|$)/.test(imp.spec);
    return layerOf(imp.target) !== "domain";
  });
  assert.deepEqual(bad, []);
});

test("scene não importa ui, app nem dev", () => {
  assertHasFiles("scene");
  const bad = violations((f, imp) => layerOf(f) === "scene" && imp.relative && ["ui", "app", "dev"].includes(layerOf(imp.target)));
  assert.deepEqual(bad, []);
});

test("ui não importa app nem dev (e dev só é importado por app)", () => {
  assertHasFiles("ui");
  const bad = violations((f, imp) => layerOf(f) === "ui" && imp.relative && ["app", "dev"].includes(layerOf(imp.target)));
  assert.deepEqual(bad, []);
  const devLeaks = violations((f, imp) => imp.relative && layerOf(imp.target) === "dev" && !["app", "dev"].includes(layerOf(f)));
  assert.deepEqual(devLeaks, []);
});

test("arquivos com até 300 linhas, salvo exceções justificadas", () => {
  assert.ok(files.length > 0, "nenhum arquivo de código encontrado");
  const lines = (rel) => readFileSync(path.join(P, rel), "utf8").replace(/\r?\n$/, "").split(/\r?\n/).length;
  const tooLong = files.filter((f) => !(f in EXCEPTIONS) && lines(f) > 300).map((f) => `${f} (${lines(f)} linhas)`);
  assert.deepEqual(tooLong, []);
  for (const [f, reason] of Object.entries(EXCEPTIONS)) {
    assert.ok(reason.trim(), `${f}: exceção sem motivo`);
    assert.ok(existsSync(path.join(P, f)), `${f}: exceção aponta para arquivo inexistente`);
    assert.ok(lines(f) > 300, `${f}: exceção desnecessária (${lines(f)} linhas); remova-a`);
  }
});
