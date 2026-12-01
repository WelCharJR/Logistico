import { initialLayout, makeSlots, normalizeLayout } from "../hangar/layout.js";
import { hallBounds } from "../hangar/hallSize.js";
import { makeFactory, makeHangar } from "../factory/factory.js";
import { demoAreas } from "./demoAreas.js";

const HALL_ST = { width: 50, depth: 36 };

// Fábrica da primeira abertura: o hangar de hoje (KC-390) e um segundo, menor (Super Tucano),
// lado a lado com 20 m livres entre eles (30 + 20 + 25 = 75).
export function demoFactory() {
  const st = {
    hall: { ...HALL_ST },
    kanbans: [
      {
        id: "K-01",
        name: "Fixadores fuselagem ST",
        x: -10,
        z: -5,
        slots: makeSlots([
          { code: "NAS1097AD4-4", name: "Rebite escareado", qty: 160, unit: "un", checkedDaysAgo: 2 },
          { code: "NAS1611-012", name: "O-ring", qty: 30, unit: "un", checkedDaysAgo: 5 },
        ]),
      },
      {
        id: "K-02",
        name: "Elétrica",
        x: 8,
        z: -5,
        slots: makeSlots([
          { code: "MS21042L3", name: "Porca autofrenante", qty: 60, unit: "un", checkedDaysAgo: 1 },
          { code: "MS3367-5-0", name: "Abraçadeira de cabos", qty: 40, unit: "un", checkedDaysAgo: 8 },
        ]),
      },
    ],
    areas: demoAreas(hallBounds(HALL_ST)).filter((a) => a.id !== "A-KC1"),
    paths: [],
  };
  return makeFactory([
    makeHangar(normalizeLayout({ ...initialLayout, areas: initialLayout.areas.filter((a) => !a.id.startsWith("A-ST")) }), { id: "H-01", name: "Montagem final KC-390", x: 0, z: 0 }),
    makeHangar(normalizeLayout(st), { id: "H-02", name: "Montagem Super Tucano", x: 75, z: 0 }),
  ]);
}
