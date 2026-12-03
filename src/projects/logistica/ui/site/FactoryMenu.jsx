import { useCallback, useState } from "react";
import { ChevronDown, Download, Factory, RotateCcw } from "lucide-react";
import HoldButton from "../common/HoldButton.jsx";
import { useDismiss } from "../common/useDismiss.js";

// Menu "Fábrica" do pátio (barra de cima): painel com "Exportar backup" e o HoldButton
// "Restaurar planta padrão". Fecha com Esc ou clique fora; pressionar dentro (segurando o botão)
// não fecha. Ao confirmar a restauração, o painel fecha.
export default function FactoryMenu({ onRestoreDefault, onExportBackup }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button className={"log-btn ghost" + (open ? " on" : "")} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" title="Planta padrão e backup">
        <Factory size={16} /> <span>Fábrica</span> <ChevronDown size={14} className="log-chev" />
      </button>
      {open && (
        <div className="log-pop log-factory-pop" role="dialog" aria-label="Planta padrão">
          <b className="log-factory-title">Planta padrão</b>
          <p>
            Volta para a planta de Gavião Peixoto. Substitui a fábrica inteira, incluindo o conteúdo dos hangares. Exporte um backup antes se quiser guardar a
            fábrica atual.
          </p>
          <div className="log-factory-actions">
            <button className="log-btn ghost" onClick={onExportBackup}>
              <Download size={15} /> Exportar backup
            </button>
            <HoldButton
              className="log-btn danger"
              onConfirm={() => {
                setOpen(false);
                onRestoreDefault();
              }}
              label="Segure para restaurar a planta padrão"
              title="Segure 2 s para restaurar (não dá para desfazer)"
            >
              <RotateCcw size={15} /> Restaurar planta padrão
            </HoldButton>
          </div>
        </div>
      )}
    </div>
  );
}
