import { Check, X } from "lucide-react";
import { ROAD } from "../../domain/factory/surfaces.js";

// Painel da ferramenta de rua (no lugar do card enquanto o modo está ligado): pontos postos,
// largura, "Fechar em anel", "Concluir" e "Cancelar". draft = { points, width, closed }.
export default function RoadToolPanel({ draft, onWidth, onClosed, onFinish, onCancel }) {
  const n = draft.points.length;
  return (
    <aside className="log-card log-yard-card" aria-label="Nova rua">
      <header>
        <div>
          <span className="log-eyebrow">Ferramenta de rua</span>
          <b className="log-surface-title">
            Nova rua · {n} {n === 1 ? "ponto" : "pontos"}
          </b>
        </div>
        <button className="log-close" onClick={onCancel} aria-label="Cancelar a rua">
          <X size={16} />
        </button>
      </header>

      <label className="log-range">
        <span>
          Largura <b>{draft.width} m</b>
        </span>
        <input type="range" min={ROAD.min} max={ROAD.max} step="1" value={draft.width} onChange={(e) => onWidth(Number(e.target.value))} />
        <small>
          De {ROAD.min} a {ROAD.max} m
        </small>
      </label>

      <button type="button" role="switch" aria-checked={draft.closed} className="log-switch" onClick={() => onClosed(!draft.closed)}>
        <span>Fechar em anel</span>
        <i aria-hidden="true" />
      </button>

      <div className="log-yard-actions">
        <button className="log-btn" onClick={onCancel}>
          <X size={15} /> Cancelar
        </button>
        <button className="log-btn primary" onClick={onFinish}>
          <Check size={15} /> Concluir
        </button>
      </div>
    </aside>
  );
}
