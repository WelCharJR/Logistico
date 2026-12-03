import { useRef, useState } from "react";
import "../styles/index.css";
import { devDataset } from "../dev/worstCase.js";
import DevDataToggle from "../dev/DevDataToggle.jsx";
import { useLayoutStore } from "./useLayoutStore.js";
import { useHangarTransition } from "./useHangarTransition.js";
import HangarScreen from "./HangarScreen.jsx";
import SiteScreen from "./SiteScreen.jsx";
import { gaviaoPeixotoFactory } from "../domain/demo/gaviaoPeixoto.js";

// Raiz do app: fábrica salva (useLayoutStore), mensagem da barra de cima e a tela do modo atual
// (pátio ou hangar), com o voo entre elas (useHangarTransition). O último hangar visitado fica
// montado e escondido enquanto o pátio está na tela; outro hangar é outra tela (key).
export default function Logistica() {
  // ?data=worst|empty|one|many|factory|factory-many|planta|demo… (só em desenvolvimento): dados de teste no lugar do layout salvo
  const [devData] = useState(devDataset);
  const [notice, setNotice] = useState("");
  const store = useLayoutStore({ devData, setNotice });
  const devToggle = import.meta.env.DEV ? <DevDataToggle current={devData?.key || null} /> : null;
  const siteViewRef = useRef(null); // câmera do pátio entre as idas ao hangar
  const enteredRef = useRef(false); // já esteve num hangar: o pátio volta com ele selecionado
  if (store.mode === "hangar") enteredRef.current = true;
  const transition = useHangarTransition({ store, siteViewRef });
  const { phase, hangarId, refs } = transition;
  // Resultado da busca (ou caixa da gaveta) noutro hangar: entra nele (com o voo) e, quando ele
  // abre, o HangarScreen acha a caixa ({ buildingId, kanbanId, slotId }).
  const pickRef = useRef(null);
  const goToBox = (pick) => {
    pickRef.current = pick;
    if (!transition.visit(pick.buildingId)) pickRef.current = null; // não entrou: o pedido não fica para depois
  };
  // "Restaurar planta padrão" (menu Fábrica do pátio): o hangar guardado sai e a fábrica inteira
  // vira a planta, com os históricos zerados (como restaurar um backup).
  const restoreDefault = () => {
    transition.forget();
    store.replaceFactory(gaviaoPeixotoFactory());
  };
  const onSite = phase === "site" || phase === "entering";
  const flying = phase === "entering" || phase === "leaving";
  return (
    <>
      {onSite && (
        <SiteScreen
          store={store}
          notice={notice}
          setNotice={setNotice}
          viewRef={siteViewRef}
          cameBack={enteredRef.current}
          devToggle={devToggle}
          flying={flying}
          onEnter={transition.enter}
          onGoToBox={goToBox}
          onRestoreDefault={restoreDefault}
          flyRef={refs.flyRef}
          returnRef={refs.returnRef}
        />
      )}
      {hangarId && (
        <HangarScreen
          key={hangarId}
          active={!onSite}
          flying={flying}
          store={store}
          notice={notice}
          setNotice={setNotice}
          devToggle={onSite ? null : devToggle}
          onLeave={transition.leave}
          onEnterOther={transition.hop}
          onGoToBox={goToBox}
          pickRef={pickRef}
          arriveRef={refs.arriveRef}
          doorRef={refs.doorRef}
        />
      )}
    </>
  );
}
