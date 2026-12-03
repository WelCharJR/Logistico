import test from "node:test";
import assert from "node:assert/strict";
import { initialLayout, normalizeLayout } from "../hangar/layout.js";
import { makeHangar, layoutOf, makeFactory, migrateV1, withLayout, sanitizeFactory } from "./factory.js";
import { nextBuildingId } from "./ids.js";
import { makeBackup, readBackup } from "./backup.js";
import { demoFactory } from "../demo/demoFactory.js";

test("v1 vira H-01 com os padrões da conversão", () => {
  const f = migrateV1({ ...initialLayout, hall: { width: 60, depth: 44 } });
  assert.equal(f.version, 2);
  assert.deepEqual(f.site, { ground: "grass", surfaces: [] });
  const [h] = f.buildings;
  assert.deepEqual([h.id, h.type, h.name, h.x, h.z, h.rotation, h.width, h.depth, h.docks, h.model], ["H-01", "hangar", "Hangar 1", 0, 0, 0, 60, 44, 2, null]);
  assert.deepEqual(h.gates, { start: true, end: true });
  assert.equal(h.content.kanbans.length, 3);
  assert.equal("hall" in h.content, false);
});
test("layoutOf(makeHangar(l)) devolve o mesmo layout, inclusive campos desconhecidos", () => {
  const l = { ...normalizeLayout(initialLayout), extra: { futuro: 1 } };
  assert.deepEqual(layoutOf(makeHangar(l)), { ...l, gates: { start: true, end: true }, docks: 2 });
});
test("makeHangar não copia gates/docks do layout para o conteúdo; withLayout só os grava se o layout os traz", () => {
  const l = { ...normalizeLayout(initialLayout), gates: { start: false, end: true }, docks: 1 };
  const h = makeHangar(l);
  assert.equal("gates" in h.content || "docks" in h.content, false);
  const f = makeFactory([{ ...makeHangar(initialLayout), gates: { start: true, end: false }, docks: 0 }]);
  const same = withLayout(f, "H-01", { ...initialLayout, hall: { width: 60, depth: 44 } }).buildings[0];
  assert.deepEqual([same.gates, same.docks], [{ start: true, end: false }, 0]);
  const g = withLayout(f, "H-01", l).buildings[0];
  assert.deepEqual([g.gates, g.docks, "gates" in g.content, "docks" in g.content], [{ start: false, end: true }, 1, false, false]);
});
test("withLayout troca só o prédio pedido e não muda o original", () => {
  const f = makeFactory([makeHangar(initialLayout), makeHangar(initialLayout, { id: "H-02", name: "B" })]);
  const g = withLayout(f, "H-02", { ...initialLayout, kanbans: [], hall: { width: 80, depth: 50 } });
  assert.equal(g.buildings[0], f.buildings[0]);
  assert.deepEqual([g.buildings[1].content.kanbans.length, g.buildings[1].width, g.buildings[1].depth], [0, 80, 50]);
  assert.equal(f.buildings[1].content.kanbans.length, 3);
  assert.throws(() => withLayout(f, "H-09", initialLayout));
});
test("sanitizeFactory recusa formato errado e completa campos que faltam", () => {
  assert.equal(sanitizeFactory(null), null);
  assert.equal(sanitizeFactory({ version: 1, buildings: [] }), null);
  assert.equal(sanitizeFactory({ version: 2, buildings: [] }), null);
  assert.equal(sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: "x", areas: [], paths: [] } }] }), null);
  const f = sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: [], areas: [], paths: [] } }] }).factory;
  assert.deepEqual([f.buildings[0].type, f.buildings[0].docks, f.buildings[0].gates.start], ["hangar", 2, true]);
});

const good = (id, extra = 0) => {
  const h = makeHangar({ ...initialLayout, kanbans: initialLayout.kanbans.slice(0, 1 + extra) }, { id });
  return JSON.parse(JSON.stringify(h));
};
test("nextBuildingId usa o menor número livre", () => {
  assert.equal(nextBuildingId([]), "H-01");
  assert.equal(nextBuildingId([{ id: "H-01" }, { id: "H-03" }]), "H-02");
  assert.equal(nextBuildingId(Array.from({ length: 99 }, (_, i) => ({ id: `H-${String(i + 1).padStart(2, "0")}` }))), "H-100");
});
test("prédio inválido é descartado e contado; os outros ficam", () => {
  const r = sanitizeFactory({ version: 2, buildings: [good("H-01"), { id: "H-02" }] });
  assert.deepEqual([r.factory.buildings.length, r.dropped], [1, 1]);
  assert.equal(sanitizeFactory({ version: 2, buildings: [{ id: "H-02" }, null] }), null);
});
test("id repetido é renomeado sem perder conteúdo", () => {
  const r = sanitizeFactory({ version: 2, buildings: [good("H-01"), good("H-01", 1)] });
  assert.deepEqual(r.factory.buildings.map((b) => b.id), ["H-01", "H-02"]);
  assert.equal(r.factory.buildings[1].content.kanbans.length, 2);
  assert.equal(r.dropped, 0);
});
test("portões e docas são normalizados", () => {
  const run = (patch) => sanitizeFactory({ version: 2, buildings: [{ ...good("H-01"), ...patch }] }).factory.buildings[0];
  assert.deepEqual(run({ gates: { start: "x", end: 0 } }).gates, { start: true, end: false });
  assert.deepEqual(run({ gates: null }).gates, { start: true, end: true });
  assert.deepEqual([run({ docks: 7 }).docks, run({ docks: -1 }).docks, run({ docks: 1.6 }).docks, run({ docks: "a" }).docks], [2, 0, 2, 2]);
});
test("sanitizeFactory é idempotente em JSON", () => {
  const f1 = sanitizeFactory({ version: 2, buildings: [good("H-01"), good("H-01", 1)] }).factory;
  const f2 = sanitizeFactory(JSON.parse(JSON.stringify(f1))).factory;
  assert.deepEqual(f2, f1);
});

const clone = (o) => JSON.parse(JSON.stringify(o));
test("fábrica v2 antiga (sem type, model e surfaces) carrega igual", () => {
  const f = clone(demoFactory());
  const novo = sanitizeFactory(clone(f)).factory;
  f.buildings.forEach((b) => { delete b.type; delete b.model; });
  delete f.site.surfaces;
  const r = sanitizeFactory(f);
  assert.equal(r.dropped, 0);
  assert.deepEqual(r.factory.buildings.map((b) => b.type), f.buildings.map(() => "hangar"));
  assert.deepEqual(r.factory, novo);
  assert.deepEqual(r.factory.site.surfaces, []);
});
test("tipo desconhecido vira predio, sem content, gates nem docks", () => {
  const f = clone(makeFactory([makeHangar(initialLayout)]));
  f.buildings.push({ id: "P-01", type: "garagem", name: "G", content: { kanbans: [], areas: [], paths: [] }, gates: { start: true }, docks: 1 });
  const b = sanitizeFactory(f).factory.buildings[1];
  assert.equal(b.type, "predio");
  assert.ok(!("content" in b) && !("gates" in b) && !("docks" in b));
});
test("prédio não-hangar tem medidas presas e id P; model só string até 40", () => {
  const f = { version: 2, buildings: [makeHangar(initialLayout), { id: "P-01", type: "predio", width: 1, height: 99, model: "x".repeat(41) }, { id: "P-01", type: "refeitorio" }] };
  const bs = sanitizeFactory(clone(f)).factory.buildings;
  assert.deepEqual([bs[1].width, bs[1].height, bs[1].model], [8, 40, null]);
  assert.deepEqual([bs[1].id, bs[2].id, bs[2].type], ["P-01", "P-02", "refeitorio"]);
});
test("fábrica sem hangar é inválida ao carregar e ao importar", () => {
  const f = { version: 2, buildings: [{ id: "P-01", type: "predio" }] };
  assert.equal(sanitizeFactory(f), null);
  assert.equal(readBackup(makeBackup(f, new Date())), null);
});
test("peças inválidas somam em dropped", () => {
  const f = clone(makeFactory([makeHangar(initialLayout)], [{ id: "S-01", kind: "road", points: [[0, 0]] }]));
  const r = sanitizeFactory(f);
  assert.equal(r.dropped, 1);
  assert.deepEqual(r.factory.site.surfaces, []);
});
test("site.ground null cai em grass; model vazio vira null; 40 caracteres passa", () => {
  const f = clone(makeFactory([makeHangar(initialLayout)]));
  f.site.ground = null;
  f.buildings[0].model = "";
  assert.equal(sanitizeFactory(f).factory.site.ground, "grass");
  assert.equal(sanitizeFactory(f).factory.buildings[0].model, null);
  f.buildings[0].model = "x".repeat(40);
  assert.equal(sanitizeFactory(f).factory.buildings[0].model, "x".repeat(40));
});

test("group: texto até 40 fica; número, vazio e 41 caracteres somem", () => {
  const empty = { kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44 } };
  const other = (id, group) => ({ id, type: "predio", name: id, x: 0, z: 0, rotation: 0, width: 24, depth: 16, height: 8, model: null, group });
  const raw = makeFactory([makeHangar(empty, { id: "H-01", group: "Ala" }), makeHangar(empty, { id: "H-02", group: 7 }), other("P-01", "x".repeat(40)), other("P-02", "x".repeat(41)), other("P-03", ""), other("P-04")]);
  const { buildings: b } = sanitizeFactory(JSON.parse(JSON.stringify(raw))).factory;
  assert.equal(b[0].group, "Ala");
  assert.equal(b[2].group, "x".repeat(40));
  for (const i of [1, 3, 4, 5]) assert.ok(!("group" in b[i]), b[i].id);
  const direct = sanitizeFactory({ version: 2, site: {}, buildings: [{ ...makeHangar(empty), group: "G" }, other("P-09", "H")] }).factory.buildings;
  assert.deepEqual(direct.map((x) => x.group), ["G", "H"]);
});
test("altura do hangar: makeHangar/layoutOf/withLayout levam hall.height; hangar salvo sem altura carrega com 8,5 m", () => {
  const empty = { kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44, height: 20 } };
  const h = makeHangar(empty);
  assert.equal(h.height, 20);
  assert.equal(layoutOf(h).hall.height, 20);
  const f = makeFactory([h]);
  assert.equal(withLayout(f, "H-01", layoutOf(h)).buildings[0].height, 20);
  assert.equal(withLayout(f, "H-01", { ...layoutOf(h), hall: { width: 80, depth: 44, height: 12 } }).buildings[0].height, 12);
  const old = clone(makeFactory([makeHangar({ ...empty, hall: { width: 60, depth: 44 } })]));
  delete old.buildings[0].height;
  const r = sanitizeFactory(old);
  assert.equal(r.dropped, 0);
  assert.equal(r.factory.buildings[0].height, 8.5);
  assert.equal(sanitizeFactory(clone({ ...f, buildings: [{ ...h, height: 99 }] })).factory.buildings[0].height, 30);
  assert.equal(sanitizeFactory(clone(f)).factory.buildings[0].height, 20);
});
test("backup leva a altura do hangar (ida e volta)", () => {
  const f = makeFactory([makeHangar({ ...normalizeLayout(initialLayout), hall: { width: 60, depth: 44, height: 18.5 } })]);
  const back = readBackup(clone(makeBackup(f, new Date("2026-12-03T12:00:00Z"))));
  assert.equal(back.buildings[0].height, 18.5);
  assert.deepEqual(back, sanitizeFactory(clone(f)).factory);
});
