import test from "node:test";
import assert from "node:assert/strict";
import { gaviaoPeixotoFactory, numberByPosition } from "./gaviaoPeixoto.js";
import { GPX_BUILDINGS } from "./gpxBuildings.js";
import { GPX_SURFACES } from "./gpxTerrain.js";
import { sanitizeFactory } from "../factory/factory.js";
import { makeBackup, readBackup } from "../factory/backup.js";
import { rectsOverlap } from "../hangar/placement.js";
import { minHallFor } from "../hangar/hallSize.js";
import { hangarsOf, isHangar, limitsOf } from "../factory/buildingTypes.js";
import { HALL_LIMITS } from "../hangar/hallSize.js";
import { overlaps, sameGroup } from "../factory/site.js";
import { MAX_SURFACES } from "../factory/surfaces.js";

const inside = ([lo, hi], v) => v >= lo && v <= hi;
const byName = (f, name) => f.buildings.find((b) => b.name === name);
const surfaces = (f) => f.site.surfaces;
const axis = (rot) => ((rot % 180) + 180) % 180;

test("planta: sanitizeFactory sem perdas e nada preso nos limites", () => {
  const f = gaviaoPeixotoFactory();
  assert.equal(f.version, 2);
  const r = sanitizeFactory(JSON.parse(JSON.stringify(f)));
  assert.equal(r.dropped, 0);
  assert.deepEqual(r.factory, f);
  for (const b of f.buildings) {
    if (isHangar(b)) {
      assert.ok(b.width % 2 === 0 && b.depth % 2 === 0, b.name);
      assert.ok(inside(HALL_LIMITS.width, b.width) && inside(HALL_LIMITS.depth, b.depth), b.name);
    } else {
      const lim = limitsOf(b.type);
      assert.ok(inside(lim.width, b.width) && inside(lim.depth, b.depth) && inside(lim.height, b.height), b.name);
    }
  }
  // o dado bruto já está dentro dos limites: nada muda de tamanho ao sanear
  for (const raw of GPX_BUILDINGS) {
    const b = byName(f, raw.name);
    assert.equal(b.width, raw.width, raw.name);
    assert.equal(b.depth, raw.depth, raw.name);
  }
  assert.equal(surfaces(f).length, GPX_SURFACES.length);
  // nenhuma peça de terreno cortada pelo limite do tipo (taxiway até 800 m, pista até 5000 m)
  const sorted = (list) => list.map(({ id, ...s }) => JSON.stringify(s)).sort();
  assert.deepEqual(sorted(surfaces(f)), sorted(GPX_SURFACES));
});

test("planta: 6 hangares com os nomes do spec; G-1350 na origem", () => {
  const f = gaviaoPeixotoFactory();
  const names = hangarsOf(f).map((b) => b.name).sort();
  assert.deepEqual(names, ["Estrutura ST/KC-390 e montagem final ST", "G-1160", "G-1340 Aviões comerciais", "G-1342", "G-1350 Logística", "Montagem final KC-390"].sort());
  const g = byName(f, "G-1350 Logística");
  assert.equal(g.x, 0);
  assert.equal(g.z, 0);
  hangarsOf(f).forEach((h) => assert.equal(h.rotation, 0, h.name));
  hangarsOf(f).forEach((h) => {
    assert.deepEqual(h.content.areas, [], h.name);
    assert.deepEqual(h.content.paths, [], h.name);
  });
  for (const name of ["G-1160", "G-1342"]) assert.deepEqual(byName(f, name).content, { kanbans: [], areas: [], paths: [] }, name);
});

test("planta: os lugares do spec estão lá, com o tipo certo", () => {
  const f = gaviaoPeixotoFactory();
  const want = [
    ["Pintura", "pintura"],
    ["FME (Fábrica de Móveis da Embraer)", "fabrica_moveis"],
    ["FME (galpão norte)", "fabrica_moveis"],
    ["Refeitório", "refeitorio"],
    ["COBE (Corpo de Bombeiros)", "bombeiros"],
    ["Auditório", "auditorio"],
    ["SAAB–Embraer", "escritorio"],
    ["Centro de Serviços Aeronáuticos", "servicos"],
    ["Subestação CPFL", "subestacao"],
    ["G-1190B Recepção", "escritorio"],
    ["Monumento Phenom", "monumento"],
    ["Réplica Super Tucano (Esquadrilha da Fumaça)", "monumento"],
    ["Plataformas de ônibus", "cobertura"],
    ["Logística", "predio"], // o "Logistics" da foto rotulada (antes "Prédio 4")
    ["Prédio 5", "predio"],
    ["Prédio 8", "predio"],
    ["Prédio 19", "predio"],
    ["Galpão ao lado do COBE", "predio"],
    ["G-1340 Aviões comerciais (ala leste)", "predio"],
  ];
  for (const [name, type] of want) assert.equal(byName(f, name)?.type, type, name);
  const kinds = new Set(surfaces(f).map((s) => s.kind));
  for (const k of ["runway", "dirt_runway", "taxiway", "pavement", "parking", "bus_stop", "road"]) assert.ok(kinds.has(k), k);
  // alas e anexos levam o grupo do prédio principal
  assert.equal(byName(f, "G-1340 Aviões comerciais (ala leste)").group, byName(f, "G-1340 Aviões comerciais").group);
  assert.ok(byName(f, "G-1340 Aviões comerciais").group);
});

test("planta: sem colisão entre grupos diferentes ou sem grupo", () => {
  const list = gaviaoPeixotoFactory().buildings;
  const bad = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (!sameGroup(list[i], list[j]) && overlaps(list[i], list[j])) bad.push(`${list[i].name} × ${list[j].name}`);
  assert.deepEqual(bad, []);
});

test("planta: prédios do mesmo grupo encostam uns nos outros (folga até 0,5 m, grupo conexo)", () => {
  const groups = new Map();
  for (const b of gaviaoPeixotoFactory().buildings) if (b.group) groups.set(b.group, [...(groups.get(b.group) ?? []), b]);
  for (const [group, list] of groups) {
    assert.ok(list.length >= 2, `grupo ${group} com um prédio só`);
    // overlaps com folga de 0,5 m: verdadeiro quando os dois ficam a menos de 0,5 m (ou se sobrepõem)
    const seen = new Set([list[0].id]);
    const queue = [list[0]];
    while (queue.length) {
      const a = queue.shift();
      for (const b of list) if (!seen.has(b.id) && overlaps(a, b, 0.5)) seen.add(b.id), queue.push(b);
    }
    assert.deepEqual(list.filter((b) => !seen.has(b.id)).map((b) => b.name), [], `grupo ${group}`);
  }
});

test("planta: ids pela posição", () => {
  const list = numberByPosition([{ x: 50, z: 100 }, { x: -50, z: 105 }, { x: 0, z: -300 }, { x: 999, z: 300 }], "P");
  assert.deepEqual(list.map((b) => [b.id, b.x]), [["P-01", 0], ["P-02", -50], ["P-03", 50], ["P-04", 999]]);
  const f = gaviaoPeixotoFactory();
  const hangars = hangarsOf(f);
  const north = Math.min(...hangars.map((h) => h.z));
  assert.equal(hangars.find((h) => h.id === "H-01").z, north);
  hangars.forEach((h, i) => assert.equal(h.id, `H-${String(i + 1).padStart(2, "0")}`));
  const others = f.buildings.filter((b) => !isHangar(b));
  others.forEach((b, i) => assert.equal(b.id, `P-${String(i + 1).padStart(2, "0")}`));
  for (const group of [hangars, others]) {
    for (let i = 1; i < group.length; i++) {
      const [a, b] = [group[i - 1], group[i]];
      const [ka, kb] = [Math.round(a.z / 20), Math.round(b.z / 20)];
      assert.ok(ka < kb || (ka === kb && a.x <= b.x), `${a.id} antes de ${b.id}`);
    }
  }
  surfaces(f).forEach((s, i) => assert.equal(s.id, `S-${String(i + 1).padStart(2, "0")}`));
  assert.equal(new Set(f.buildings.map((b) => b.id)).size, f.buildings.length);
});

test("planta: pista 4967×45 a oeste dos prédios, com os prédios no terço norte", () => {
  const f = gaviaoPeixotoFactory();
  const runway = surfaces(f).find((s) => s.kind === "runway");
  assert.equal(runway.width, 4967);
  assert.equal(runway.depth, 45);
  assert.ok(Math.abs(axis(runway.rotation) - 90) <= 5, "de norte a sul");
  const minX = Math.min(...hangarsOf(f).map((h) => h.x - h.width / 2));
  assert.ok(runway.x + 22.5 < minX);
  const north = runway.z - runway.width / 2;
  const meanZ = f.buildings.reduce((s, b) => s + b.z, 0) / f.buildings.length;
  assert.ok(meanZ > north && meanZ < north + runway.width / 3, `z médio ${meanZ}`);
});

test("planta: pista de terra de 1800 m a oeste da principal, paralela (±5°)", () => {
  const f = gaviaoPeixotoFactory();
  const runway = surfaces(f).find((s) => s.kind === "runway");
  const dirt = surfaces(f).filter((s) => s.kind === "dirt_runway").sort((a, b) => b.width - a.width)[0];
  assert.equal(dirt.width, 1800);
  assert.ok(dirt.x < runway.x - 45);
  assert.ok(Math.abs(axis(dirt.rotation) - axis(runway.rotation)) <= 5);
});

test("planta: estrada de 12 m, rotatória fechada, ponto de ônibus e até 500 peças", () => {
  const f = gaviaoPeixotoFactory();
  const roads = surfaces(f).filter((s) => s.kind === "road");
  assert.ok(roads.some((r) => r.width === 12 && !r.closed && r.points.length >= 2));
  assert.ok(roads.some((r) => r.closed && r.points.length >= 3));
  roads.forEach((r) => assert.ok(r.width >= 4 && r.width <= 30));
  assert.ok(surfaces(f).some((s) => s.kind === "bus_stop"));
  assert.ok(surfaces(f).length <= MAX_SURFACES);
  assert.ok(f.buildings.length + surfaces(f).length <= 500);
});

test("planta: kanbans só nos hangares 2, 9, 10 e 11 (16, 16, 24, 12)", () => {
  const f = gaviaoPeixotoFactory(Date.parse("2026-12-02T12:00:00Z"));
  const want = { "Montagem final KC-390": 16, "Estrutura ST/KC-390 e montagem final ST": 16, "G-1350 Logística": 24, "G-1340 Aviões comerciais": 12, "G-1160": 0, "G-1342": 0 };
  assert.deepEqual(Object.fromEntries(hangarsOf(f).map((h) => [h.name, h.content.kanbans.length])), want);
  for (const h of hangarsOf(f)) {
    const ks = h.content.kanbans;
    const min = minHallFor({ ...h.content });
    assert.ok(min.width <= h.width && min.depth <= h.depth, h.name);
    ks.forEach((k) => assert.ok(k.z < 0 && k.slots.some((s) => s.code), `${h.name} ${k.id}`));
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) assert.equal(rectsOverlap(ks[i], ks[j]), false);
  }
  // o mesmo now dá a mesma planta
  assert.deepEqual(gaviaoPeixotoFactory(Date.parse("2026-12-02T12:00:00Z")), f);
});

test("backup da planta volta igual", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  const f = gaviaoPeixotoFactory(now.getTime());
  assert.deepEqual(readBackup(JSON.parse(JSON.stringify(makeBackup(f, now)))), f);
});

test("planta: torre de controle de 30 m encostada no anexo baixo, a sudeste do pátio 16", () => {
  const f = gaviaoPeixotoFactory();
  const torre = byName(f, "Torre de controle");
  const anexo = byName(f, "Torre de controle (anexo)");
  assert.equal(torre.type, "torre");
  assert.deepEqual([torre.width, torre.depth, torre.height], [8, 8, 30]);
  assert.equal(torre.group, anexo.group);
  assert.ok(overlaps(torre, anexo, 0.5));
  assert.ok(anexo.height <= 6);
  const patio = surfaces(f).find((s) => s.kind === "pavement" && s.x === -190 && s.z === 472);
  assert.ok(torre.x > patio.x && torre.z > patio.z && Math.hypot(torre.x - patio.x, torre.z - patio.z) < 200);
});

test("planta: administrativos abaixo de 8,5 m (mais baixos que qualquer hangar); refeitório e recepção baixos", () => {
  const f = gaviaoPeixotoFactory();
  for (const b of f.buildings.filter((b) => ["escritorio", "refeitorio", "auditorio", "bombeiros"].includes(b.type))) assert.ok(b.height < 8.5, b.name);
  for (const name of ["Refeitório", "Refeitório (ala sul)", "G-1190B Recepção"]) assert.ok(byName(f, name).height <= 6, name);
});

test("planta: alturas dos hangares pelas fotos; alas e anexos nunca mais altos que o hangar do grupo", () => {
  const f = gaviaoPeixotoFactory();
  for (const name of ["Montagem final KC-390", "Estrutura ST/KC-390 e montagem final ST", "G-1350 Logística"]) assert.equal(byName(f, name).height, 20, name);
  for (const name of ["G-1160", "G-1342"]) assert.ok(byName(f, name).height < 20 && byName(f, name).height >= 8.5, name);
  assert.ok(byName(f, "G-1342").height < byName(f, "G-1160").height);
  for (const h of hangarsOf(f)) {
    assert.ok(inside(HALL_LIMITS.height, h.height), h.name);
    for (const b of f.buildings.filter((b) => !isHangar(b) && h.group && b.group === h.group)) assert.ok(b.height <= h.height, `${b.name} (${b.height}) > ${h.name} (${h.height})`);
  }
});

test("planta: o \"Logistics\" da foto rotulada é o antigo Prédio 4, a nordeste da Estrutura ST/KC-390", () => {
  const f = gaviaoPeixotoFactory();
  const log = byName(f, "Logística");
  const st = byName(f, "Estrutura ST/KC-390 e montagem final ST");
  assert.equal(byName(f, "Prédio 4"), undefined);
  assert.deepEqual([log.type, log.width, log.depth], ["predio", 64, 137]);
  assert.ok(log.x > st.x && log.z < st.z);
  assert.equal(f.buildings.filter((b) => b.name === "Logística").length, 1);
});
