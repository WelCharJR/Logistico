import { Clock, Package, PackageCheck, PackageX, CircleHelp, Search, Star, TriangleAlert, X } from "lucide-react";
import { STATUS, checkedText, countStatus } from "../../domain/stock/stock.js";
import { spreadByHangar } from "../../domain/search/searchFactory.js";

const STATUS_ICON = { full: PackageCheck, ok: PackageCheck, low: TriangleAlert, out: PackageX, unknown: CircleHelp };
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);

// Detalhe de um kanban na busca: quanto tem e o aviso quando não dá para confiar no número.
function stockDetail({ stock, unit }) {
  if (stock.status === "unknown") return checkedText(stock.lastDays) + " · pode não ter mais";
  if (stock.status === "out") return "Caixa vazia · " + checkedText(stock.lastDays);
  const stale = stock.staleBoxes ? " · " + plural(stock.staleBoxes, "caixa sem conferência", "caixas sem conferência") : "";
  return stock.qty + " " + (unit || "un") + " em " + plural(stock.boxes - stock.staleBoxes, "caixa", "caixas") + stale;
}

// Busca de material da barra de cima: campo, favoritos, buscas recentes e resultados
// ("H-02 · K-01" + código; onPickResult(kanban, slot, buildingId)).
// disabled: o campo fica desligado com o placeholder dado.
export default function SearchBox({ query, onQuery, searchResults, searchGroups = [], onPickResult, recent = [], favs = [], onToggleFav = () => {}, disabled = false, placeholder = "Buscar material por código ou descrição…" }) {
  const fav = favs.includes(query.trim().toUpperCase());
  if (disabled)
    return (
      <div className="log-search log-search-off">
        <Search size={16} aria-hidden="true" />
        <input id="log-search-input" value="" disabled placeholder={placeholder} aria-label="Localizar material" readOnly />
      </div>
    );
  return (
    <div className="log-search">
      <Search size={16} aria-hidden="true" />
      <input
        id="log-search-input"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onQuery("");
          // Enter: vai direto para o primeiro resultado
          if (e.key === "Enter" && searchGroups[0]) onPickResult(searchGroups[0].kanban, searchGroups[0].slot, searchGroups[0].buildingId);
        }}
        placeholder={placeholder}
        aria-label="Localizar material"
        autoComplete="off"
      />
      {query.trim().length > 1 && (
        <button
          className={"log-search-fav" + (fav ? " on" : "")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onToggleFav(query)}
          aria-pressed={fav}
          aria-label={fav ? "Tirar dos favoritos" : "Favoritar esta busca"}
          title={fav ? "Tirar dos favoritos" : "Favoritar esta busca"}
        >
          <Star size={14} />
        </button>
      )}
      {query && (
        <button className="log-search-clear" onClick={() => onQuery("")} aria-label="Limpar busca">
          <X size={14} />
        </button>
      )}
      {!query.trim() && (favs.length > 0 || recent.length > 0) && (
        <div className="log-search-results log-search-memory">
          {favs.length > 0 && (
            <>
              <span className="log-eyebrow">Favoritos</span>
              <div className="log-chips">
                {favs.map((f) => (
                  <button key={f} className="log-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => onQuery(f)}>
                    <Star size={12} className="log-chip-star" /> {f}
                  </button>
                ))}
              </div>
            </>
          )}
          {recent.length > 0 && <span className="log-eyebrow">Buscas recentes</span>}
          {recent.map((r) => (
            <button key={r} className="log-recent" onMouseDown={(e) => e.preventDefault()} onClick={() => onQuery(r)}>
              <Clock size={14} /> <span>{r}</span>
            </button>
          ))}
        </div>
      )}
      {query.trim() && (
        <div className="log-search-results">
          <SearchSummary results={searchResults} groups={searchGroups} />
          {searchGroups.length ? (
            spreadByHangar(searchGroups, 10).map((g) => {
              const Icon = STATUS_ICON[g.stock.status] || Package;
              const status = STATUS[g.stock.status];
              return (
                <button
                  key={(g.buildingId || "") + "-" + g.kanban.id + "-" + g.code}
                  className={"tone-" + status.tone}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onPickResult(g.kanban, g.slot, g.buildingId)}
                >
                  <span className="log-result-icon">
                    <Icon size={15} />
                  </span>
                  <span>
                    <span className="log-result-head">
                      <b>
                        <span className="log-code">{g.buildingId ? g.buildingId + " · " + g.kanban.id : g.kanban.id}</span>
                        {g.code}
                      </b>
                      <span className="log-stock-badge">{status.label}</span>
                    </span>
                    <small>{stockDetail(g)}</small>
                  </span>
                </button>
              );
            })
          ) : (
            <small className="log-empty">Nenhum material encontrado.</small>
          )}
        </div>
      )}
    </div>
  );
}

// Topo da busca: "MS21042 em 3 kanbans" + contagem por situação.
function SearchSummary({ results, groups }) {
  if (!results.length) return <span className="log-eyebrow">Sem resultados</span>;
  const codes = new Set(groups.map((g) => g.code));
  const counts = countStatus(groups);
  const hangars = new Set(groups.map((g) => g.buildingId).filter(Boolean)).size;
  const parts = [
    [counts.full + counts.ok, "com estoque", "green"],
    [counts.low, "acabando", "amber"],
    [counts.unknown, "sem informação", "gray"],
    [counts.out, "acabou", "red"],
  ].filter(([n]) => n);
  return (
    <div className="log-search-summary">
      <span className="log-eyebrow">
        {codes.size === 1 ? [...codes][0] + " em " + plural(groups.length, "kanban", "kanbans") : plural(groups.length, "resultado", "resultados")}
        {hangars > 1 && " · " + plural(hangars, "hangar", "hangares")}
      </span>
      <div>
        {parts.map(([n, label, tone]) => (
          <span key={label} className={"log-stock-badge tone-" + tone}>
            {n} {label}
          </span>
        ))}
      </div>
      {counts.unknown > 0 && <small>Onde está "sem informação", ninguém conferiu há mais de 30 dias: confira antes de ir.</small>}
    </div>
  );
}
