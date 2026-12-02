import { RotateCw, Trash2, X } from "lucide-react";
import HoldButton from "../common/HoldButton.jsx";
import { BUILDING_TYPES, OTHER_LIMITS, typeOf } from "../../domain/factory/buildingTypes.js";

const SIZES = [
  ["width", "Largura"],
  ["depth", "Profundidade"],
  ["height", "Altura"],
];

// Card de um prédio que não é hangar (refeitório, bombeiros…): não tem conteúdo, então não há
// "Entrar". Nome, tamanho (barras presas em OTHER_LIMITS, passo de 1 m), girar 90° e apagar
// (segurar 2 s; sempre disponível, a fábrica só precisa manter um hangar).
// onUpdate(patch) recebe { name } | { width } | { depth } | { height }; onRotate(graus).
export default function BuildingCard({ building: b, onUpdate, onRotate, onRemove, onClose }) {
  const label = BUILDING_TYPES[typeOf(b.type)].label;
  return (
    <aside className="log-card log-yard-card" aria-label={label + " " + b.id}>
      <header>
        <div>
          <span className="log-eyebrow">
            {label} <span className="log-code">{b.id}</span>
          </span>
          <input className="log-title-input" maxLength={60} value={b.name} onChange={(e) => onUpdate({ name: e.target.value })} aria-label="Nome do prédio" />
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </header>

      {SIZES.map(([key, name]) => (
        <label className="log-range" key={key}>
          <span>
            {name} <b>{b[key]} m</b>
          </span>
          <input type="range" min={OTHER_LIMITS[key][0]} max={OTHER_LIMITS[key][1]} step="1" value={b[key]} onChange={(e) => onUpdate({ [key]: Number(e.target.value) })} />
          <small>
            De {OTHER_LIMITS[key][0]} a {OTHER_LIMITS[key][1]} m
          </small>
        </label>
      ))}

      <p className="log-hall-note">
        {(b.width * b.depth).toLocaleString("pt-BR")} m² · giro {b.rotation || 0}°
      </p>

      <div className="log-yard-actions">
        <button className="log-btn" onClick={() => onRotate(90)}>
          <RotateCw size={15} /> Girar 90°
        </button>
        <HoldButton className="log-btn danger" onConfirm={onRemove} label={"Segure para apagar o prédio " + b.id} title="Segure 2 s para apagar (Ctrl+Z desfaz)">
          <Trash2 size={15} /> Apagar
        </HoldButton>
      </div>
    </aside>
  );
}
