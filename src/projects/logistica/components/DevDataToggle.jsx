import { DEV_DATASETS } from "../data/worstCase.js";

// Chave de dados de teste (só em desenvolvimento): troca o conjunto pela URL e recarrega.
export default function DevDataToggle({ current }) {
  const go = (key) => {
    const url = new URL(location.href);
    if (key) url.searchParams.set("data", key);
    else url.searchParams.delete("data");
    location.href = url.toString();
  };
  const options = [[null, "Demo"], ...Object.entries(DEV_DATASETS)];
  return (
    <div className="log-dev-toggle" role="group" aria-label="Dados de teste">
      {options.map(([key, label]) => (
        <button key={label} className={current === key ? "on" : ""} onClick={() => go(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}
