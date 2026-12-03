import { DoorOpen, LogIn, Trash2, X } from "lucide-react";
import HoldButton from "../common/HoldButton.jsx";
import { layoutOf } from "../../domain/factory/factory.js";
import { HALL_LIMITS, minHallFor } from "../../domain/hangar/hallSize.js";

const GATES = [
  ["start", "Ponta esquerda"],
  ["end", "Ponta direita"],
];

// Card do hangar selecionado no pátio: nome, tamanho (mínimo = o que o conteúdo precisa),
// portões nas pontas, docas no fundo, entrar e apagar (segurar 2 s; some quando só resta um).
// onUpdate(patch) recebe { name } | { width } | { depth } | { height } | { gates } | { docks }.
export default function HangarCard({ building: b, canRemove, onUpdate, onEnter, onRemove, onClose }) {
  const min = minHallFor(layoutOf(b));
  const kanbans = b.content.kanbans.length;
  return (
    <aside className="log-card log-yard-card" aria-label={"Hangar " + b.id}>
      <header>
        <div>
          <span className="log-eyebrow">
            Hangar <span className="log-code">{b.id}</span>
          </span>
          <input className="log-title-input" maxLength={60} value={b.name} onChange={(e) => onUpdate({ name: e.target.value })} aria-label="Nome do hangar" />
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </header>

      {[
        ["width", "Largura"],
        ["depth", "Profundidade"],
      ].map(([key, label]) => (
        <label className="log-range" key={key}>
          <span>
            {label} <b>{b[key]} m</b>
          </span>
          {/* a barra começa no mínimo que cabe o conteúdo: o trilho inteiro arrasta */}
          <input type="range" min={min[key]} max={HALL_LIMITS[key][1]} step="2" value={b[key]} onChange={(e) => onUpdate({ [key]: Number(e.target.value) })} />
          <small>{min[key] > HALL_LIMITS[key][0] ? "Mínimo " + min[key] + " m: há itens perto da borda" : "Mínimo " + HALL_LIMITS[key][0] + " m"}</small>
        </label>
      ))}
      <label className="log-range">
        <span>
          Altura <b>{b.height.toLocaleString("pt-BR")} m</b>
        </span>
        <input type="range" min={HALL_LIMITS.height[0]} max={HALL_LIMITS.height[1]} step="0.5" value={b.height} onChange={(e) => onUpdate({ height: Number(e.target.value) })} aria-label="Altura do hangar" />
        <small>De {HALL_LIMITS.height[0]} a {HALL_LIMITS.height[1]} m até o beiral</small>
      </label>

      <div className="log-yard-field">
        <span className="log-eyebrow">
          <DoorOpen size={13} /> Portões de hangar
        </span>
        {GATES.map(([key, label]) => (
          <button key={key} type="button" role="switch" aria-checked={b.gates[key]} className="log-switch" onClick={() => onUpdate({ gates: { [key]: !b.gates[key] } })}>
            <span>{label}</span>
            <i aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="log-yard-field">
        <span className="log-eyebrow">Docas de caminhão no fundo</span>
        <div className="log-seg" role="group" aria-label="Docas">
          {[0, 1, 2].map((n) => (
            <button key={n} type="button" className={b.docks === n ? "on" : ""} aria-pressed={b.docks === n} onClick={() => onUpdate({ docks: n })}>
              {n}
            </button>
          ))}
        </div>
      </div>

      <p className="log-hall-note">
        {(b.width * b.depth).toLocaleString("pt-BR")} m² · {kanbans} {kanbans === 1 ? "kanban" : "kanbans"} · {b.content.areas.length} {b.content.areas.length === 1 ? "área" : "áreas"}
      </p>

      <div className="log-yard-actions">
        <button className="log-btn primary" onClick={onEnter}>
          <LogIn size={15} /> Entrar
        </button>
        {canRemove && (
          <HoldButton className="log-btn danger" onConfirm={onRemove} label={"Segure para apagar o hangar " + b.id} title="Segure 2 s para apagar (Ctrl+Z desfaz)">
            <Trash2 size={15} /> Apagar
          </HoldButton>
        )}
      </div>
    </aside>
  );
}
