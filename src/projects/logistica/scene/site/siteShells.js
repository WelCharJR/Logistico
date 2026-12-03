import { buildShell } from "./buildShell.js";
import { buildOtherShell } from "./buildOtherShell.js";
import { isHangar } from "../../domain/factory/buildingTypes.js";

// Cascas dos prédios do pátio: hangar (buildShell) ou outro tipo (buildOtherShell). Recria só
// quando muda o que a casca desenha; telhado esmaecido e casca escondida sobrevivem à recriação.
// Com modelo 3D no catálogo, a casca em código aparece até o modelo chegar e então fica escondida
// no mesmo grupo (sem chamadas de desenho); no voo de entrada (telhado < 1) ela volta no lugar dele.
const shellKey = (b) =>
  (isHangar(b) ? ["hangar", b.width, b.depth, b.height, b.gates?.start, b.gates?.end, b.docks] : [b.type, b.width, b.depth, b.height]).concat(b.model ?? "").join("|");

const roofOf = (group) => group.children.find((o) => o.userData.role === "roof") ?? null;

// Medidas reais do prédio para o encaixe: comprimento = width, largura = depth (o hangar não tem
// altura própria e usa a do catálogo).
const targetOf = (b, entry) => ({ length: b.width, width: b.depth, height: Number.isFinite(b.height) ? b.height : entry.size[2] });

// models = { entryFor, load, cached, place } (scene/models/loadModel.js: defaultModels).
export function createSiteShells(root, models) {
  const shells = new Map(); // id -> { group, key, model }
  const roofAlpha = new Map(); // id -> opacidade do telhado (só quando < 1)
  const hiddenIds = new Set();
  let disposed = false;

  const applyRoof = (id) => {
    const entry = shells.get(id);
    if (!entry) return;
    const a = roofAlpha.get(id) ?? 1;
    const { group, model } = entry;
    if (model) {
      // modelo inteiro (a = 1) ou casca em código no voo (telhado esmaecendo)
      model.visible = a >= 1;
      for (const o of group.children) if (o !== model) o.visible = a < 1;
    }
    const roof = roofOf(group);
    if (!roof) return; // só hangares têm telhado à parte
    // o voo de entrada chama isto a cada quadro: só recompila o material quando muda a transparência
    if (roof.material.transparent !== a < 1) {
      roof.material.transparent = a < 1;
      roof.material.needsUpdate = true;
    }
    roof.material.opacity = a;
    roof.material.depthWrite = a >= 1;
    roof.visible = a > 0 && !(model && a >= 1);
  };

  // Pede o modelo do prédio: já em cache entra na hora (sem um quadro em código); senão entra quando
  // chegar, se a casca ainda for a mesma e a camada não tiver sido descartada.
  const wantModel = (b, entry) => {
    const want = models?.entryFor?.(b);
    if (!want) return;
    const attach = (template) => {
      if (!template || disposed || shells.get(b.id) !== entry) return;
      const model = models.place(template, want, targetOf(b, want));
      if (!model) return console.warn("Modelo não encaixou nas medidas do prédio, usando o desenho em código:", want.url);
      model.userData.role = "model";
      entry.model = model;
      entry.group.add(model);
      applyRoof(b.id);
    };
    const cached = models.cached(want.url);
    if (cached !== undefined) attach(cached);
    else Promise.resolve(models.load(want.url, want.category)).then(attach, () => {});
  };
  const applyHidden = (id) => {
    const entry = shells.get(id);
    if (entry) entry.group.visible = !hiddenIds.has(id);
  };

  const remove = (id) => {
    const entry = shells.get(id);
    if (!entry) return;
    root.remove(entry.group);
    entry.group.dispose();
    shells.delete(id);
  };

  return {
    // Casca do prédio, criada ou refeita se a forma mudou.
    ensure(b) {
      const key = shellKey(b);
      let entry = shells.get(b.id);
      if (!entry || entry.key !== key) {
        remove(b.id);
        entry = { group: isHangar(b) ? buildShell(b) : buildOtherShell(b), key, model: null };
        shells.set(b.id, entry);
        root.add(entry.group);
        wantModel(b, entry);
        applyRoof(b.id);
      }
      applyHidden(b.id);
      return entry.group;
    },
    // Apaga a casca e esquece o estado (telhado, escondido).
    forget(id) {
      remove(id);
      roofAlpha.delete(id);
      hiddenIds.delete(id);
    },
    get: (id) => shells.get(id)?.group ?? null,
    has: (id) => shells.has(id),
    ids: () => [...shells.keys()],
    groups: () => [...shells.values()].map((e) => e.group),
    setRoofOpacity(id, a) {
      const v = Math.min(1, Math.max(0, a));
      if (v >= 1) roofAlpha.delete(id);
      else roofAlpha.set(id, v);
      applyRoof(id);
    },
    setHidden(id, hidden) {
      if (hidden) hiddenIds.add(id);
      else hiddenIds.delete(id);
      applyHidden(id);
    },
    isHidden: (id) => hiddenIds.has(id),
    // O dispose da casca só descarta o que é dela: o modelo compartilha a geometria do cache.
    dispose() {
      disposed = true;
      [...shells.keys()].forEach(remove);
    },
  };
}
