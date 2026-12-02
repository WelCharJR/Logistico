// Menor número livre: H-01, H-02… (hangar) ou P-01… (outros prédios); dois dígitos, passando de 99 vira H-100.
export function nextBuildingId(buildings, prefix = "H") {
  const used = new Set(buildings.map((b) => b.id));
  for (let n = 1; ; n++) {
    const id = `${prefix}-${String(n).padStart(2, "0")}`;
    if (!used.has(id)) return id;
  }
}

// Menor número livre de peça de terreno: S-01, S-02…
export const nextSurfaceId = (surfaces) => nextBuildingId(surfaces, "S");
