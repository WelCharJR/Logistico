import { RotateCw, Trash2, X } from "lucide-react";
import HoldButton from "../common/HoldButton.jsx";
import { ROAD, SURFACE_KINDS, SURFACE_MIN } from "../../domain/factory/surfaces.js";

// Card de uma peça de terreno (sem nome nem rótulo). Rua: largura, "Fechar em anel" (com 3 pontos
// ou mais) e apagar. Retângulo (pista, taxiway, pavimento, estacionamento): largura e profundidade
// (de 4 m até o máximo do tipo, passo 1), girar 90° e apagar (segurar 2 s).
// onUpdate(patch): { width } | { depth } | { closed }; onRotate(graus).
export default function SurfaceCard({ surface: s, onUpdate, onRotate, onRemove, onClose }) {
  const kind = SURFACE_KINDS[s.kind];
  const road = s.kind === "road";
  const sizes = road
    ? [["width", "Largura", ROAD.min, ROAD.max]]
    : [
        ["width", "Largura", SURFACE_MIN, kind.max[0]],
        ["depth", "Profundidade", SURFACE_MIN, kind.max[1]],
      ];
  const canRing = road && s.points.length >= 3;
  return (
    <aside className="log-card log-yard-card" aria-label={kind.label + " " + s.id}>
      <header>
        <div>
          <span className="log-eyebrow">
            {kind.label} <span className="log-code">{s.id}</span>
          </span>
          <b className="log-surface-title">{road ? `${s.points.length} pontos` : `${s.width} × ${s.depth} m`}</b>
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </header>

      {sizes.map(([key, name, min, max]) => (
        <label className="log-range" key={key}>
          <span>
            {name} <b>{s[key]} m</b>
          </span>
          <input type="range" min={min} max={max} step="1" value={s[key]} onChange={(e) => onUpdate({ [key]: Number(e.target.value) })} />
          <small>
            De {min} a {max.toLocaleString("pt-BR")} m
          </small>
        </label>
      ))}

      {road ? (
        <button type="button" role="switch" aria-checked={s.closed} className="log-switch" disabled={!canRing} title={canRing ? undefined : "Precisa de pelo menos 3 pontos"} onClick={() => onUpdate({ closed: !s.closed })}>
          <span>Fechar em anel</span>
          <i aria-hidden="true" />
        </button>
      ) : (
        <p className="log-hall-note">
          {(s.width * s.depth).toLocaleString("pt-BR")} m² · giro {s.rotation || 0}°
        </p>
      )}

      <div className="log-yard-actions">
        {!road && (
          <button className="log-btn" onClick={() => onRotate(90)}>
            <RotateCw size={15} /> Girar 90°
          </button>
        )}
        <HoldButton className="log-btn danger" onConfirm={onRemove} label={"Segure para apagar " + s.id} title="Segure 2 s para apagar (Ctrl+Z desfaz)">
          <Trash2 size={15} /> Apagar
        </HoldButton>
      </div>
    </aside>
  );
}
