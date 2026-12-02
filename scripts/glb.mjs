// GLB mínimo (glTF 2.0 binário) para os modelos de teste: uma caixa de 24 vértices com posição e
// normal, índices e um nó com TRS. Sem dependências.
const FACES = [
  // normal, eixo u, eixo v (u × v = normal: triângulos no sentido anti-horário vistos de fora)
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];

const pad4 = (buf, fill) => {
  const extra = (4 - (buf.length % 4)) % 4;
  return extra ? Buffer.concat([buf, Buffer.alloc(extra, fill)]) : buf;
};

export function boxGlb({ size = [1, 1, 1], translation = [0, 0, 0], rotationYDeg = 0, scale = 1 } = {}) {
  const half = size.map((v) => v / 2);
  const positions = [];
  const normals = [];
  const indices = [];
  for (const [n, u, v] of FACES) {
    const base = positions.length / 3;
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
      for (let k = 0; k < 3; k++) {
        positions.push((n[k] + su * u[k] + sv * v[k]) * half[k]);
        if (k === 2) normals.push(...n);
      }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const pos = Buffer.from(new Float32Array(positions).buffer);
  const nor = Buffer.from(new Float32Array(normals).buffer);
  const idx = pad4(Buffer.from(new Uint16Array(indices).buffer), 0);
  const bin = Buffer.concat([pos, nor, idx]);
  const half2 = (rotationYDeg * Math.PI) / 360;
  const json = {
    asset: { version: "2.0", generator: "logistico scripts/glb.mjs" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation, rotation: [0, Math.sin(half2), 0, Math.cos(half2)], scale: [scale, scale, scale] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 24, type: "VEC3", min: half.map((v) => -v), max: half },
      { bufferView: 1, componentType: 5126, count: 24, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: indices.length, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.length, target: 34962 },
      { buffer: 0, byteOffset: pos.length, byteLength: nor.length, target: 34962 },
      { buffer: 0, byteOffset: pos.length + nor.length, byteLength: indices.length * 2, target: 34963 },
    ],
    buffers: [{ byteLength: bin.length }],
  };
  const jsonChunk = pad4(Buffer.from(JSON.stringify(json), "utf8"), 0x20);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + bin.length, 8);
  const chunk = (type, data) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(data.length, 0);
    h.writeUInt32LE(type, 4);
    return Buffer.concat([h, data]);
  };
  return Buffer.concat([header, chunk(0x4e4f534a, jsonChunk), chunk(0x004e4942, bin)]);
}
