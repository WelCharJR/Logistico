import { useRef, useState } from "react";
import "../styles/index.css";
import { devDataset } from "../dev/worstCase.js";
import DevDataToggle from "../dev/DevDataToggle.jsx";
import { useLayoutStore } from "./useLayoutStore.js";
import HangarScreen from "./HangarScreen.jsx";
import SiteScreen from "./SiteScreen.jsx";

// Raiz do app: fábrica salva (useLayoutStore), mensagem da barra de cima e a tela do modo atual
// (pátio ou hangar). Trocar de modo desmonta uma cena e monta a outra.
export default function Logistica() {
  // ?data=worst|empty|one|many (só em desenvolvimento): dados de teste no lugar do layout salvo
  const [devData] = useState(devDataset);
  const [notice, setNotice] = useState("");
  const store = useLayoutStore({ devData, setNotice });
  const devToggle = import.meta.env.DEV ? <DevDataToggle current={devData?.key || null} /> : null;
  const siteViewRef = useRef(null); // câmera do pátio entre as idas ao hangar
  const enteredRef = useRef(false); // já esteve num hangar: o pátio volta com ele selecionado
  if (store.mode === "hangar") enteredRef.current = true;
  if (store.mode === "site") return <SiteScreen store={store} notice={notice} setNotice={setNotice} viewRef={siteViewRef} cameBack={enteredRef.current} devToggle={devToggle} />;
  // key: outro hangar é outra tela (seleção, câmera e cena começam do zero)
  return <HangarScreen key={store.activeId} store={store} notice={notice} setNotice={setNotice} devToggle={devToggle} />;
}
