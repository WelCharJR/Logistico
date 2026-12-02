import test from "node:test";
import assert from "node:assert/strict";
import { boxGlb } from "./glb.mjs";

const parse = (buf) => {
  assert.equal(buf.readUInt32LE(0), 0x46546c67, "magic glTF");
  assert.equal(buf.readUInt32LE(4), 2, "versão 2");
  assert.equal(buf.readUInt32LE(8), buf.length, "tamanho total");
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), 0x4e4f534a, "pedaço JSON");
  assert.equal(jsonLen % 4, 0);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const binAt = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binAt);
  assert.equal(buf.readUInt32LE(binAt + 4), 0x004e4942, "pedaço BIN");
  assert.equal(binAt + 8 + binLen, buf.length);
  return { json, bin: buf.subarray(binAt + 8, binAt + 8 + binLen) };
};

test("boxGlb gera GLB válido (magic, versão 2, tamanho, accessor min/max)", () => {
  const { json, bin } = parse(boxGlb({ size: [30, 10, 20], translation: [800, 120, -300], rotationYDeg: 37, scale: 100 }));
  assert.equal(json.asset.version, "2.0");
  const prim = json.meshes[0].primitives[0];
  const pos = json.accessors[prim.attributes.POSITION];
  assert.equal(pos.count, 24);
  assert.deepEqual(pos.min, [-15, -5, -10]);
  assert.deepEqual(pos.max, [15, 5, 10]);
  assert.equal(json.accessors[prim.attributes.NORMAL].count, 24);
  assert.equal(json.accessors[prim.indices].count, 36);
  assert.equal(json.buffers[0].byteLength, bin.length);
  const node = json.nodes[json.scenes[0].nodes[0]];
  assert.deepEqual(node.translation, [800, 120, -300]);
  assert.deepEqual(node.scale, [100, 100, 100]);
  const half = (37 * Math.PI) / 360;
  assert.ok(Math.abs(node.rotation[1] - Math.sin(half)) < 1e-12 && Math.abs(node.rotation[3] - Math.cos(half)) < 1e-12);
  for (const view of json.bufferViews) assert.ok(view.byteOffset + view.byteLength <= bin.length);
});

test("boxGlb sem TRS usa o nó sem transformação", () => {
  const { json } = parse(boxGlb({ size: [1, 2, 3] }));
  const node = json.nodes[0];
  assert.deepEqual(node.translation, [0, 0, 0]);
  assert.deepEqual(node.scale, [1, 1, 1]);
});
