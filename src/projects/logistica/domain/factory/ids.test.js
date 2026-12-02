import test from "node:test";
import assert from "node:assert/strict";
import { nextBuildingId, nextSurfaceId } from "./ids.js";

test("nextBuildingId: menor número livre, dois dígitos", () => {
  assert.equal(nextBuildingId([]), "H-01");
  assert.equal(nextBuildingId([{ id: "H-01" }, { id: "H-02" }]), "H-03");
  assert.equal(nextBuildingId([{ id: "H-02" }]), "H-01");
  assert.equal(nextBuildingId([{ id: "X" }]), "H-01");
});

test("nextBuildingId com prefixo P ignora os H; nextSurfaceId usa S", () => {
  assert.equal(nextBuildingId([{ id: "H-01" }, { id: "P-01" }], "P"), "P-02");
  assert.equal(nextBuildingId([{ id: "H-01" }], "P"), "P-01");
  assert.equal(nextSurfaceId([]), "S-01");
  assert.equal(nextSurfaceId([{ id: "S-01" }, { id: "S-03" }]), "S-02");
});
