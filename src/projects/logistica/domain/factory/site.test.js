import test from "node:test";
import assert from "node:assert/strict";
import { SITE, footprint, overlaps, snapPose, canPlace, moveBuilding, addHangar, addBuilding, updateBuilding, removeBuilding, siteBounds, buildingBounds, restoreSite, restoreSiteChecked } from "./site.js";
import { makeHangar, makeFactory, layoutOf } from "./factory.js";
import { makeBuilding } from "./buildingTypes.js";
import { addSurface, addRoad } from "./siteSurfaces.js";
import { minHallFor } from "../hangar/hallSize.js";

const empty = { kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44 } };
const hangar = (id, x = 0, z = 0, rotation = 0, layout = empty) => makeHangar(layout, { id, name: id, x, z, rotation });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("dois hangares encostados colidem; a 6 m não", () => {
  const a = hangar("H-01", 0, 0);
  assert.equal(overlaps(a, hangar("H-02", 60, 0)), true);
  assert.equal(overlaps(a, hangar("H-02", 66, 0)), false);
  assert.equal(overlaps(a, hangar("H-02", 65, 0)), true);
  assert.equal(overlaps(a, hangar("H-02", 0, 80)), false);
});

test("girar 90° troca largura por profundidade no footprint", () => {
  const spans = (pts) => [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  const [x0, x1, z0, z1] = spans(footprint(hangar("H-01", 10, 5, 0)));
  assert.deepEqual([x0, x1, z0, z1], [-20, 40, -17, 27]);
  const r = spans(footprint(hangar("H-01", 10, 5, 90)));
  [-12, 32, -25, 35].forEach((v, i) => near(r[i], v));
  assert.equal(footprint(hangar("H-01")).length, 4);
});

test("snapPose: grade e 90°; free usa 5°", () => {
  assert.deepEqual(snapPose({ x: 1.4, z: -2.6, rotation: 100 }), { x: 1, z: -3, rotation: 90 });
  assert.deepEqual(snapPose({ x: 1.4, z: -2.6, rotation: 100 }, { free: true }), { x: 1, z: -3, rotation: 100 });
  assert.equal(snapPose({ x: 0, z: 0, rotation: -90 }).rotation, 270);
  assert.equal(snapPose({ x: 0, z: 0, rotation: 359 }).rotation, 0);
  assert.equal(Object.is(snapPose({ x: -0.2, z: 0, rotation: 0 }).x, -0), false);
});

test("moveBuilding recusa colisão e não muda a fábrica", () => {
  const f = makeFactory([hangar("H-01", 0, 0), hangar("H-02", 100, 0)]);
  const snapshot = JSON.stringify(f);
  assert.equal(moveBuilding(f, "H-02", { x: 60, z: 0, rotation: 0 }), null);
  assert.equal(canPlace(f, "H-02", { x: 60, z: 0, rotation: 0 }), false);
  assert.equal(JSON.stringify(f), snapshot);
  const ok = moveBuilding(f, "H-02", { x: 0, z: 100, rotation: 90 });
  assert.equal(ok.buildings[1].z, 100);
  assert.equal(ok.buildings[1].rotation, 90);
  assert.equal(f.buildings[1].z, 0);
  assert.equal(canPlace(f, "H-02", { x: 100, z: 0, rotation: 0 }), true);
});

test("addHangar escolhe código e lugar livres", () => {
  const f = makeFactory([hangar("H-01", 0, 0)]);
  const { factory, id } = addHangar(f);
  assert.equal(id, "H-02");
  assert.equal(factory.buildings.length, 2);
  const b = factory.buildings[1];
  assert.equal(b.name, "Hangar 2");
  assert.equal(overlaps(factory.buildings[0], b), false);
  assert.equal(Math.abs(b.x) % 10, 0);
  assert.equal(Math.abs(b.z) % 10, 0);
  assert.equal(addHangar(f, { name: "Montagem" }).factory.buildings[1].name, "Montagem");
  assert.equal(f.buildings.length, 1);
  const third = addHangar(factory);
  assert.equal(third.id, "H-03");
  assert.equal(third.factory.buildings.length, 3);
});

test("updateBuilding não deixa menor que o conteúdo", () => {
  const layout = { ...empty, kanbans: [{ id: "k1", x: 29, z: 0, rotation: 0 }] };
  const f = makeFactory([makeHangar(layout, { id: "H-01" })]);
  const min = minHallFor(layoutOf(f.buildings[0]));
  assert.ok(min.width > 40);
  const r = updateBuilding(f, "H-01", { width: 40 });
  assert.equal(r.buildings[0].width, min.width);
  assert.equal(f.buildings[0].width, 60);
  const r2 = updateBuilding(f, "H-01", { name: "Novo", gates: { start: false, end: true }, docks: 1 });
  assert.equal(r2.buildings[0].name, "Novo");
  assert.equal(r2.buildings[0].docks, 1);
  assert.equal(r2.buildings[0].gates.start, false);
  assert.equal(r2.buildings[0].width, 60);
});

test("updateBuilding devolve null se o novo tamanho colidir", () => {
  const f = makeFactory([hangar("H-01", 0, 0), hangar("H-02", 70, 0)]);
  assert.equal(updateBuilding(f, "H-01", { width: 80 }), null);
  assert.notEqual(updateBuilding(f, "H-01", { width: 60 }), null);
});

test("removeBuilding recusa o último", () => {
  const f = makeFactory([hangar("H-01"), hangar("H-02", 100, 0)]);
  const r = removeBuilding(f, "H-01");
  assert.deepEqual(r.buildings.map((b) => b.id), ["H-02"]);
  assert.equal(f.buildings.length, 2);
  assert.equal(removeBuilding(r, "H-02"), null);
});

test("siteBounds cobre todos com margem de 40 m", () => {
  const f = makeFactory([hangar("H-01", 0, 0), hangar("H-02", 100, 50)]);
  assert.equal(SITE.margin, 40);
  assert.deepEqual(siteBounds(f), { minX: -70, maxX: 170, minZ: -62, maxZ: 112 });
});

test("rotação 45°: colide perto, não colide longe", () => {
  const a = hangar("H-01", 0, 0, 45);
  assert.equal(overlaps(a, hangar("H-02", 60, 0)), true);
  assert.equal(overlaps(a, hangar("H-02", 100, 0)), false);
  assert.equal(overlaps(a, hangar("H-02", 0, 100)), false);
});

test("overlaps é simétrico para poses quaisquer", () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (let i = 0; i < 2000; i++) {
    const pose = () => hangar("H-01", rnd() * 160 - 80, rnd() * 160 - 80, rnd() * 360);
    const a = pose();
    const b = pose();
    assert.equal(overlaps(a, b), overlaps(b, a), `par ${i}`);
  }
});

test("updateBuilding valida docks e gates; pose sem rotation mantém a atual", () => {
  const f = makeFactory([hangar("H-01", 0, 0, 90), hangar("H-02", 200, 0)]);
  const r = updateBuilding(f, "H-01", { docks: 9, gates: { start: 0, extra: 1 } });
  assert.equal(r.buildings[0].docks, 2);
  assert.deepEqual(r.buildings[0].gates, { start: false, end: true });
  assert.equal(updateBuilding(f, "H-01", { docks: -3 }).buildings[0].docks, 0);
  assert.equal(moveBuilding(f, "H-01", { x: 0, z: 50 }).buildings[0].rotation, 90);
  assert.equal(canPlace(f, "H-01", { x: 0, z: 50 }), true);
});

test("addHangar não compartilha arrays entre hangares", () => {
  const { factory } = addHangar(makeFactory([hangar("H-01")]));
  const { factory: f2 } = addHangar(factory);
  assert.notEqual(f2.buildings[1].content.kanbans, f2.buildings[2].content.kanbans);
});

test("restoreSite: volta as cascas da foto e mantém o conteúdo de agora", () => {
  const kanban = { id: "K-01", name: "", x: 28, z: 0, rotation: 0, slots: [] };
  const old = makeFactory([hangar("H-01", 0, 0), hangar("H-02", 100, 0)]);
  // depois da foto: H-02 andou, H-01 ganhou um kanban na borda, H-03 foi criado
  const now = makeFactory([
    { ...hangar("H-01", 0, 0), width: 80, content: { ...old.buildings[0].content, kanbans: [kanban] } },
    { ...hangar("H-02", 120, 0), name: "Novo" },
    hangar("H-03", 0, 100),
  ]);
  const back = restoreSite({ ...old, buildings: [{ ...old.buildings[0], width: 40 }, old.buildings[1]] }, now);
  assert.deepEqual(back.buildings.map((b) => b.id), ["H-01", "H-02"]);
  assert.deepEqual(back.buildings[0].content.kanbans, [kanban]);
  assert.ok(back.buildings[0].width >= minHallFor(layoutOf(now.buildings[0])).width);
  assert.equal(back.buildings[1].x, 100);
  assert.equal(back.buildings[1].name, "H-02");
});

test("restoreSite: prédio apagado volta com o conteúdo da foto", () => {
  const withK = { ...empty, kanbans: [{ id: "K-01", name: "", x: 0, z: 0, rotation: 0, slots: [] }] };
  const old = makeFactory([hangar("H-01"), hangar("H-02", 100, 0, 0, withK)]);
  const back = restoreSite(old, makeFactory([hangar("H-01")]));
  assert.equal(back.buildings[1].content.kanbans.length, 1);
});

test("restoreSiteChecked: desfazer que voltaria a encostar um hangar que cresceu é recusado", () => {
  // H-02 estava a 66 m; foi movido para 200; depois H-01 cresceu para 80 m com um kanban na borda
  const before = makeFactory([hangar("H-01"), hangar("H-02", 66, 0)]);
  const kanban = { id: "K-01", name: "", x: 38, z: 0, rotation: 0, slots: [] };
  const grown = { ...hangar("H-01"), width: 80, content: { ...before.buildings[0].content, kanbans: [kanban] } };
  const now = makeFactory([grown, hangar("H-02", 200, 0)]);
  assert.equal(restoreSiteChecked(before, now), null);
  // sem colisão: devolve a mesma coisa que restoreSite
  assert.deepEqual(restoreSiteChecked(before, makeFactory([hangar("H-01"), hangar("H-02", 200, 0)])).buildings[1].x, 66);
});

test("restoreSiteChecked: par que já encostava em `now` não bloqueia restauração alheia; novo encosto é recusado", () => {
  const before = makeFactory([hangar("H-01"), hangar("H-02", 200, 0), hangar("H-03", 400, 0)]);
  // agora H-01 e H-02 já se sobrepõem; H-03 foi movido
  const now = makeFactory([hangar("H-01"), hangar("H-02", 10, 0), hangar("H-03", 600, 0)]);
  const r = restoreSiteChecked({ ...before, buildings: [now.buildings[0], now.buildings[1], before.buildings[2]] }, now);
  assert.ok(r);
  assert.equal(r.buildings[2].x, 400);
  // restaurar H-03 para cima de H-01 cria um encosto novo
  const bad = { ...before, buildings: [now.buildings[0], now.buildings[1], hangar("H-03", 20, 0)] };
  assert.equal(restoreSiteChecked(bad, now), null);
});

test("addBuilding de refeitório: P-01, 'Refeitório 1', sem colidir", () => {
  const f = makeFactory([hangar("H-01")]);
  const a = addBuilding(f, "refeitorio");
  assert.equal(a.id, "P-01");
  assert.equal(a.factory.buildings[1].name, "Refeitório 1");
  const b = addBuilding(a.factory, "refeitorio");
  assert.equal(b.id, "P-02");
  assert.equal(b.factory.buildings[2].name, "Refeitório 2");
  const [h, p1, p2] = b.factory.buildings;
  assert.equal(overlaps(h, p1) || overlaps(h, p2) || overlaps(p1, p2), false);
  assert.equal(addBuilding(f).id, "H-02");
  assert.equal(addHangar(f).factory.buildings[1].name, "Hangar 2");
});

test("só o último hangar não pode ser apagado", () => {
  const { factory } = addBuilding(makeFactory([hangar("H-01")]), "predio");
  assert.equal(removeBuilding(factory, "H-01"), null);
  assert.equal(removeBuilding(factory, "X"), null);
  assert.deepEqual(removeBuilding(factory, "P-01").buildings.map((b) => b.id), ["H-01"]);
});

test("updateBuilding num prédio: altura presa e colisão recusada", () => {
  const { factory } = addBuilding(makeFactory([hangar("H-01")]), "predio");
  const up = updateBuilding(factory, "P-01", { height: 99, width: 1, name: "X", docks: 1, gates: { start: false } });
  const b = up.buildings[1];
  assert.deepEqual([b.height, b.width, b.name], [40, 8, "X"]);
  assert.ok(!("docks" in b) && !("gates" in b));
  assert.equal(updateBuilding(factory, "P-01", { width: 200, depth: 200 }), null);
});

test("updateBuilding num prédio que já encosta noutro: nome e altura mudam, tamanho ainda é checado", () => {
  const { factory } = addBuilding(makeFactory([hangar("H-01")]), "predio");
  // P-01 colado no hangar (como um prédio que veio assim de um backup)
  const touching = { ...factory, buildings: factory.buildings.map((b) => (b.id === "P-01" ? { ...b, x: 0, z: 0 } : b)) };
  const renamed = updateBuilding(touching, "P-01", { name: "Portaria" });
  assert.equal(renamed.buildings[1].name, "Portaria");
  assert.equal(updateBuilding(touching, "P-01", { height: 20 }).buildings[1].height, 20);
  assert.equal(updateBuilding(touching, "P-01", { width: 30 }), null);
});

test("restoreSite devolve as peças da foto e não mexe no conteúdo dos hangares", () => {
  const kanban = { id: "K-01", name: "", x: 0, z: 0, rotation: 0, slots: [] };
  const old = addBuilding(makeFactory([hangar("H-01")]), "predio").factory;
  const withRoad = addRoad(old, { points: [[0, 0], [10, 0]], closed: false, width: 8 }).factory;
  const now = { ...withRoad, buildings: [{ ...withRoad.buildings[0], content: { ...empty, kanbans: [kanban] } }, { ...withRoad.buildings[1], height: 20 }] };
  const back = restoreSite(old, now);
  assert.deepEqual(back.site.surfaces, []);
  assert.deepEqual(back.buildings[0].content.kanbans, [kanban]);
  assert.equal(back.buildings[1].height, old.buildings[1].height);
});

test("siteBounds inclui a pista; buildingBounds não", () => {
  const base = makeFactory([hangar("H-01")]);
  const { factory } = addSurface(base, "runway", { x: 2000, z: 0 });
  const wide = { ...factory, site: { ...factory.site, surfaces: [{ ...factory.site.surfaces[0], width: 3500 }] } };
  assert.ok(siteBounds(wide).maxX >= 3750 + SITE.margin);
  assert.deepEqual(buildingBounds(wide), siteBounds(base));
});

test("mesmo grupo encosta; grupo diferente ou sem grupo precisa de 6 m", () => {
  const mk = (g1, g2) => {
    const a = { ...hangar("H-01", 0, 0), ...(g1 ? { group: g1 } : {}) };
    const b = { ...makeBuilding("predio", { id: "P-01", name: "P", width: 60, depth: 44, group: g2 }), x: 60, z: 0 };
    return makeFactory([a, { ...b, x: 100, z: 0 }]);
  };
  const to = (f) => moveBuilding(f, "P-01", { x: 60, z: 0 });
  assert.ok(to(mk("A", "A")));
  assert.equal(to(mk("A", "B")), null);
  assert.equal(to(mk("A", undefined)), null);
  assert.equal(to(mk(undefined, undefined)), null);
});

test("restoreSiteChecked não recusa a foto por pares do mesmo grupo", () => {
  const a = { ...hangar("H-01", 0, 0), group: "A" };
  const b = { ...makeBuilding("predio", { id: "P-01", name: "P", width: 60, depth: 44, group: "A" }), x: 60, z: 0 };
  const apart = makeFactory([a, { ...b, x: 100 }]);
  const snap = makeFactory([a, b]);
  assert.ok(restoreSiteChecked(snap, apart));
  const ungrouped = makeFactory([a, { ...b, group: undefined }]);
  assert.equal(restoreSiteChecked(ungrouped, apart), null);
});

test("updateBuilding num hangar: altura presa em 6–30 m; mudar largura não mexe na altura; restoreSite volta a altura", () => {
  const f = makeFactory([hangar("H-01")]);
  assert.equal(f.buildings[0].height, 8.5);
  const tall = updateBuilding(f, "H-01", { height: 20 });
  assert.equal(tall.buildings[0].height, 20);
  assert.equal(updateBuilding(f, "H-01", { height: 99 }).buildings[0].height, 30);
  assert.equal(updateBuilding(f, "H-01", { height: 1 }).buildings[0].height, 6);
  assert.equal(updateBuilding(tall, "H-01", { width: 80 }).buildings[0].height, 20);
  assert.equal(updateBuilding(tall, "H-01", { width: 80, height: 12 }).buildings[0].height, 12);
  assert.equal(restoreSite(f, tall).buildings[0].height, 8.5);
  assert.equal(restoreSite(tall, f).buildings[0].height, 20);
});
