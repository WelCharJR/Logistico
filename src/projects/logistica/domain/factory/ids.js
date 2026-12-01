// Menor número livre de prédio: H-01, H-02… (dois dígitos; passando de 99 vira H-100).
export function nextBuildingId(buildings) {
  const used = new Set(buildings.map((b) => b.id));
  for (let n = 1; ; n++) {
    const id = `H-${String(n).padStart(2, "0")}`;
    if (!used.has(id)) return id;
  }
}
