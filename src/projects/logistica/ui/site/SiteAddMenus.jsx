import { useState } from "react";
import { Building2, Bus, ChevronDown, LandPlot, Mountain, Plane, PlaneTakeoff, Plus, Route, SquareParking, TowerControl, Warehouse } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";
import { BUILDING_TYPES } from "../../domain/factory/buildingTypes.js";
import { SURFACE_KINDS } from "../../domain/factory/surfaces.js";

const SURFACE_ICONS = { road: Route, runway: PlaneTakeoff, taxiway: Plane, pavement: LandPlot, parking: SquareParking, bus_stop: Bus, dirt_runway: Mountain };
const SURFACE_HINTS = { road: "clique ponto a ponto" };

// Menu que abre abaixo do botão (log-pop log-menu): fecha com Esc, clique fora ou ao escolher.
function AddMenu({ label, title, primary, items }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button className={"log-btn " + (primary ? "primary" : "ghost") + (open ? " on" : "")} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" title={title}>
        <Plus size={16} /> <span>{label}</span> <ChevronDown size={14} className="log-chev" />
      </button>
      {open && (
        <div className="log-pop log-menu" role="menu" aria-label={title}>
          {items.map(({ key, icon: Icon, text, hint, run }) => (
            <button
              key={key}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                run();
              }}
            >
              <Icon size={16} />
              <span>
                {text}
                {hint && <small>{hint}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Botões do pátio na barra de cima: "+ Prédio" (hangar e os outros tipos) e "+ Terreno" (rua liga a
// ferramenta de rua; os retângulos aparecem no centro da vista).
export default function SiteAddMenus({ onAddBuilding, onAddSurface, onStartRoad }) {
  const buildings = Object.entries(BUILDING_TYPES).map(([key, { label }]) => ({
    key,
    icon: key === "hangar" ? Warehouse : key === "torre" ? TowerControl : Building2,
    text: label,
    run: () => onAddBuilding(key),
  }));
  const surfaces = Object.entries(SURFACE_KINDS).map(([key, { label }]) => ({
    key,
    icon: SURFACE_ICONS[key],
    text: label,
    hint: SURFACE_HINTS[key],
    run: () => (key === "road" ? onStartRoad() : onAddSurface(key)),
  }));
  return (
    <>
      <AddMenu label="Prédio" title="Adicionar prédio" primary items={buildings} />
      <AddMenu label="Terreno" title="Adicionar terreno" items={surfaces} />
    </>
  );
}
