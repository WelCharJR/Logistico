import { useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { pathTypes } from "../../domain/constants.js";
import { AIRCRAFT, AREA_TYPES, hasModel, hasStage, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import { STATION_STATUS, stationState } from "../../domain/stations/stationStatus.js";

const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const meters = (m) => Number(m).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " m";
const EMPTY = {
  kanbans: "Nenhum kanban ainda. Use + Kanban.",
  areas: "Nenhuma área desenhada. Use a ferramenta Área.",
  paths: "Nenhum caminho desenhado. Use a ferramenta Caminho.",
};

// Lista do layout em abas (canto inferior direito). Clicar seleciona e leva a câmera até o item.
export default function ListCard({ layout, selected, onPick, onClose }) {
  const [tab, setTab] = useState("kanbans");
  const rowsRef = useRef(null);
  const [more, setMore] = useState(false); // ainda há linhas abaixo (mostra o degradê)
  const checkMore = () => {
    const el = rowsRef.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  };
  // a linha selecionada (na cena ou na lista) fica sempre visível
  useEffect(() => {
    rowsRef.current?.querySelector(".log-row.active")?.scrollIntoView({ block: "nearest" });
    checkMore();
  }, [selected, tab, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = [
    ["kanbans", "Kanbans", layout.kanbans.length],
    ["areas", "Áreas", layout.areas.length],
    ["paths", "Caminhos", layout.paths.length],
  ];
  let rows = [];
  if (tab === "kanbans")
    rows = layout.kanbans.map((k) => {
      const used = k.slots.filter((s) => s.code).length;
      const pct = Math.round((used / k.slots.length) * 100);
      return {
        id: k.id,
        name: k.name,
        sub: plural(used, "caixa ocupada", "caixas ocupadas"),
        pill: pct + "%",
        tone: pct >= 75 ? "high" : pct > 0 ? "mid" : "low",
        bar: pct,
      };
    });
  if (tab === "areas")
    rows = layout.areas.map((raw) => {
      // estação: tipo, aeronave, progresso e a situação (cor do andon) no selo
      const a = sanitizeArea(raw);
      if (!hasModel(a.type)) return { id: a.id, name: a.name, sub: `${a.points.length} vértices`, pill: "Área", tone: "area" };
      const st = stationState(a, layout.kanbans);
      return {
        id: a.id,
        name: a.name,
        sub: AREA_TYPES[a.type].label + " · " + AIRCRAFT[a.aircraft].label + (hasStage(a.type) ? " · " + Math.round(a.progress) + "%" : ""),
        pill: STATION_STATUS[st.status].label,
        tone: "st-" + STATION_STATUS[st.status].tone,
      };
    });
  if (tab === "paths")
    rows = layout.paths.map((p) => ({
      id: p.id,
      name: p.name,
      sub: `${pathTypes[p.type]?.label || "Rota logística"} · ${meters(p.width)}`,
      pill: p.type === "pedestrian" ? "Pessoas" : "Logística",
      tone: p.type === "pedestrian" ? "road" : "route",
    }));

  return (
    <section className="log-card log-list-card">
      <div className="log-tabs" role="tablist">
        {tabs.map(([key, label, count]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
            {label} <em>{count}</em>
          </button>
        ))}
        {onClose && (
          <button className="log-close log-tabs-close" onClick={onClose} aria-label="Recolher lista" title="Recolher lista">
            <X size={15} />
          </button>
        )}
      </div>
      <div className="log-rows" ref={rowsRef} onScroll={checkMore} data-more={more || undefined}>
        {rows.length ? (
          rows.map((r) => (
            <button key={r.id} className={"log-row" + (selected === r.id ? " active" : "")} onClick={() => onPick(r.id)} title={(r.name?.trim() || "Sem nome") + "\n" + r.sub}>
              <span className="log-row-id"><span className="log-code">{r.id}</span></span>
              <span className="log-row-main">
                {r.name?.trim() ? <b>{r.name}</b> : <b className="log-unnamed">Sem nome</b>}
                <small>{r.sub}</small>
              </span>
              {r.bar !== undefined && (
                <span className="log-row-bar" aria-hidden="true">
                  <i style={{ clipPath: `inset(0 ${100 - (r.bar)}% 0 0 round 99px)` }} />
                </span>
              )}
              <span className={"log-pill " + r.tone}>{r.pill}</span>
              <ChevronRight size={15} className="log-row-chevron" />
            </button>
          ))
        ) : (
          <p className="log-empty">{EMPTY[tab]}</p>
        )}
      </div>
    </section>
  );
}
