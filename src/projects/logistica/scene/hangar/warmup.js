// Pré-aquecimento da GPU com a tela do hangar escondida (durante o voo de entrada), por partes e com
// o mesmo orçamento da montagem, para o primeiro quadro visível (no meio da transição) não compilar
// nem subir quase nada:
//   1. compila os programas de cada grupo da cena (compile; com KHR_parallel_shader_compile o
//      navegador compila em paralelo) e espera ficarem prontos (compileAsync);
//   2. desenha (na tela escondida) um grupo de cada vez (sobe geometrias e texturas), sem sombra;
//   3. um último desenho com tudo e a sombra (programas e mapa de sombra).
// step() a cada quadro escondido: true quando terminou.
const BUDGET_MS = 8;

export function createWarmup({ renderer, scene, camera }, { now = () => performance.now() } = {}) {
  let phase = "idle";
  let alive = true;
  let items = [];
  const stats = { compileMaxMs: 0, waitMs: 0, uploadMaxMs: 0, finalMs: 0, frames: 0 }; // window.__hangar.warm()
  // Grupos da cena (as luzes ficam sempre ligadas: mudam a chave dos programas).
  const groups = () => scene.children.filter((o) => !o.isLight && o.visible);
  const each = (fn) => {
    const t0 = now();
    let n = 0;
    while (items.length && (n === 0 || now() - t0 < BUDGET_MS)) {
      fn(items.shift());
      n++;
    }
    return now() - t0;
  };
  const renderOnly = (only) => {
    const shown = groups();
    shown.forEach((o) => (o.visible = o === only));
    renderer.render(scene, camera);
    shown.forEach((o) => (o.visible = true));
  };
  return {
    stats,
    step() {
      if (phase === "done") return true;
      stats.frames++;
      if (phase === "idle") {
        // escondida, a tela não tem tamanho: usa o da janela (o palco ocupa a janela no computador).
        // Mudar o tamanho na hora da troca espera a GPU terminar tudo: melhor já estar certo.
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        items = groups();
        phase = "compile";
      }
      if (phase === "compile") {
        stats.compileMaxMs = Math.max(stats.compileMaxMs, each((o) => renderer.compile(o, camera, scene)));
        if (!items.length) {
          phase = "wait";
          const t0 = now();
          const next = () => alive && ((phase = "upload"), (items = groups()), (stats.waitMs = now() - t0));
          renderer.compileAsync(scene, camera).then(next, next); // já compilado: só espera ficar pronto
        }
      } else if (phase === "upload") {
        const auto = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        stats.uploadMaxMs = Math.max(stats.uploadMaxMs, each(renderOnly));
        renderer.shadowMap.autoUpdate = auto;
        if (!items.length) phase = "final";
      } else if (phase === "final") {
        const t0 = now();
        renderer.render(scene, camera);
        stats.finalMs = now() - t0;
        phase = "done";
      }
      return phase === "done";
    },
    dispose() {
      alive = false;
    },
  };
}
