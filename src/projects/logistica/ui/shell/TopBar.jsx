import { useEffect, useRef, useState } from "react";
import { Boxes, Check, ChevronDown, ChevronRight, CircleCheck, CircleHelp, Eye, Grid3x3, Layers, Moon, Navigation, Package, Plus, Ruler, SlidersHorizontal, Sun, SunMoon, TriangleAlert } from "lucide-react";
import SearchBox from "./SearchBox.jsx";

const DAY = {
  day: { icon: Sun, label: "Dia" },
  night: { icon: Moon, label: "Noite" },
  cycle: { icon: SunMoon, label: "Ciclo dia e noite" },
};

// Painel que abre abaixo de um botão: fecha com Esc ou clique fora (sem desmarcar nada na cena).
function useDismiss(open, close) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && close();
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, close]);
  return ref;
}

// Barra superior: marca e caminho, busca de material, mensagem de status, relógio e ações.
// mode "site" (pátio): caminho "Fábrica", busca (na fábrica inteira) e só o botão "+ Hangar".
// mode "hangar": caminho "Fábrica › H-01 Nome" (building = { id, name }); "Fábrica" chama onGoSite.
export default function TopBar({
  mode = "hangar",
  building = null,
  hangarCount = 1,
  onGoSite = () => {},
  onAddHangar = () => {},
  query,
  onQuery,
  searchResults,
  searchGroups = [],
  onPickResult,
  notice,
  viewOnly,
  onToggleViewOnly,
  showGrid,
  showStructure,
  dayMode = "day",
  onCycleDayMode = () => {},
  onToggleGrid,
  onToggleStructure,
  onAddKanban,
  onOpenInventory,
  onOpenHall,
  hallOpen,
  onOpenNav,
  navOpen,
  badge = { label: "Estoque ok", tone: "ok" },
  kpiPanel = null,
  helpOpen = false,
  onToggleHelp = () => {},
  recent = [],
  favs = [],
  onToggleFav = () => {},
}) {
  const site = mode === "site";
  const [kpiOpen, setKpiOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const kpiRef = useDismiss(kpiOpen, () => setKpiOpen(false));
  const viewRef = useDismiss(viewOpen, () => setViewOpen(false));
  const BadgeIcon = badge.tone === "ok" ? CircleCheck : TriangleAlert;
  const DayIcon = (DAY[dayMode] || DAY.day).icon;
  const viewItems = [
    { icon: Grid3x3, label: "Grade", on: showGrid, run: onToggleGrid },
    { icon: Layers, label: "Estrutura do galpão", on: showStructure, run: onToggleStructure },
    { icon: DayIcon, label: (DAY[dayMode] || DAY.day).label, hint: "clique para trocar", on: dayMode !== "day", run: onCycleDayMode },
    { icon: Eye, label: "Modo visualização", hint: "sem edição", on: viewOnly, run: onToggleViewOnly },
    ...(viewOnly ? [] : [{ icon: Ruler, label: "Tamanho do hangar", on: hallOpen, run: () => (setViewOpen(false), onOpenHall()) }]),
  ];
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(id);
  }, []);
  const time = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <header className="log-top">
      <div className="log-brand">
        <span className="log-logo" aria-hidden="true">
          <Boxes size={18} strokeWidth={2.4} />
        </span>
        <div>
          <b>Hangar Digital</b>
          {site ? (
            <small className="log-crumb">
              Fábrica · {hangarCount} {hangarCount === 1 ? "hangar" : "hangares"}
            </small>
          ) : (
            <nav className="log-crumb" aria-label="Caminho">
              <button onClick={onGoSite} title="Voltar ao pátio da fábrica">
                Fábrica
              </button>
              <ChevronRight size={12} aria-hidden="true" />
              {building && (
                <span className="log-crumb-here" aria-current="page">
                  <span className="log-code">{building.id}</span> <span className="log-crumb-name">{building.name || "Sem nome"}</span>
                </span>
              )}
            </nav>
          )}
        </div>
      </div>

      {onQuery ? (
        <SearchBox query={query} onQuery={onQuery} searchResults={searchResults} searchGroups={searchGroups} onPickResult={onPickResult} recent={recent} favs={favs} onToggleFav={onToggleFav} />
      ) : (
        <SearchBox query="" onQuery={() => {}} disabled placeholder="Entre num hangar para buscar" />
      )}

      {/* indicadores: um selo com a pior situação; clique abre os cards */}
      {!site && (
        <div className="log-pop-anchor" ref={kpiRef}>
          <button className={"log-badge tone-" + badge.tone + (kpiOpen ? " on" : "")} onClick={() => setKpiOpen((o) => !o)} aria-expanded={kpiOpen} title="Indicadores do hangar">
            <BadgeIcon size={15} /> <span>{badge.label}</span>
          </button>
          {kpiOpen && <div className="log-pop log-kpi-pop">{kpiPanel}</div>}
        </div>
      )}

      <p className="log-notice" role="status" title={notice} key={notice}>
        {notice}
      </p>

      <div className="log-site" title="Salvo neste navegador">
        <small>Salvo · {time}</small>
      </div>

      {site ? (
        <div className="log-actions">
          <button className="log-btn primary" onClick={onAddHangar}>
            <Plus size={16} /> <span>Hangar</span>
          </button>
        </div>
      ) : (
        <div className="log-actions">
          <div className="log-pop-anchor" ref={viewRef}>
            <button className={"log-btn ghost log-view-btn" + (viewOpen ? " on" : "") + (viewOnly ? " view" : "")} onClick={() => setViewOpen((o) => !o)} aria-expanded={viewOpen} title="Opções de visualização">
              <SlidersHorizontal size={16} /> <span>Visualização</span> <ChevronDown size={14} className="log-chev" />
            </button>
            {viewOpen && (
              <div className="log-pop log-menu" role="menu">
                {viewItems.map(({ icon: Icon, label, hint, on, run }) => (
                  <button key={label} role="menuitemcheckbox" aria-checked={!!on} className={on ? "on" : ""} onClick={run}>
                    <Icon size={16} />
                    <span>
                      {label}
                      {hint && <small>{hint}</small>}
                    </span>
                    {on && <Check size={15} className="log-menu-check" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className={"log-icon-btn" + (helpOpen ? " on" : "")} onClick={onToggleHelp} aria-pressed={helpOpen} title="Como usar" aria-label="Como usar">
            <CircleHelp size={17} />
          </button>
          <button className={"log-btn ghost" + (navOpen ? " on" : "")} onClick={onOpenNav} aria-pressed={navOpen} title="Rota até o kanban mais perto (GPS)">
            <Navigation size={16} /> <span>Rota</span>
          </button>
          <button className="log-btn ghost" onClick={onOpenInventory}>
            <Package size={16} /> <span>Materiais</span>
          </button>
          {!viewOnly && (
            <button className="log-btn primary" onClick={onAddKanban}>
              <Plus size={16} /> <span>Kanban</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
