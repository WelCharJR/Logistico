import test from "node:test";
import assert from "node:assert/strict";
import { nextBuildingId } from "./ids.js";

test("nextBuildingId: menor número livre, dois dígitos", () => {
  assert.equal(nextBuildingId([]), "H-01");
  assert.equal(nextBuildingId([{ id: "H-01" }, { id: "H-02" }]), "H-03");
  assert.equal(nextBuildingId([{ id: "H-02" }]), "H-01");
  assert.equal(nextBuildingId([{ id: "X" }]), "H-01");
});
