import * as THREE from "three";
import { COLORS } from "../core/theme.js";
import { alertBadge, stockAlertsCached } from "../../domain/stock/stock.js";

// Selo flutuante de cada hangar no pátio: código, nome e alertas de estoque do conteúdo.
// Um sprite por hangar, sempre do mesmo tamanho na tela; some quando a câmera está longe.
export const LABEL = { y: 13.5, hideBeyond: 700, px: 30 };

const SEP = " · ";
// Prédio alto (que não é hangar) leva o selo acima do telhado.
const labelY = (b) => Math.max(LABEL.y, Number.isFinite(b.height) ? b.height + 3 : 0);
const TONES = { red: "#e5484d", amber: "#d98a00" };

export const alertsOf = (building) => stockAlertsCached(building.content?.kanbans ?? []);

const alertCount = ({ low = 0, out = 0 } = {}) => low + out;

// Partes do selo: código, nome e (só com alertas) "N alerta(s)" com a cor da pior situação.
export function labelParts(building, counts = alertsOf(building)) {
  const parts = { code: building.id, name: building.name ?? "", alerts: null, tone: null };
  if (alertCount(counts) > 0) {
    const badge = alertBadge(counts);
    parts.alerts = badge.label;
    parts.tone = badge.tone;
  }
  return parts;
}

export function labelText(building, counts) {
  const { code, name, alerts } = labelParts(building, counts);
  return [code, name, alerts].filter(Boolean).join(SEP);
}

// Desenha o selo num canvas: pílula branca (azul se selecionado), código no chip amarelo, nome e chip de alerta.
function drawLabel(parts, selected) {
  if (typeof document === "undefined") return { texture: new THREE.Texture(), aspect: 4 };
  const s = 2; // resolução dobrada (telas densas)
  const h = 64 * s;
  const font = (w) => `${w} ${26 * s}px Inter, system-ui, sans-serif`;
  const measure = document.createElement("canvas").getContext("2d");
  measure.font = font(800);
  const codeW = measure.measureText(parts.code).width + 22 * s;
  measure.font = font(600);
  const name = parts.name.length > 40 ? parts.name.slice(0, 39) + "…" : parts.name;
  const nameW = measure.measureText(name).width;
  const alertW = parts.alerts ? measure.measureText(parts.alerts).width + 24 * s : 0;
  const pad = 12 * s;
  const gap = 12 * s;
  const w = Math.ceil(pad + codeW + gap + nameW + (parts.alerts ? gap + alertW : 0) + pad + 4 * s);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  // sombra leve e pílula
  ctx.shadowColor = "rgba(29,36,51,0.22)";
  ctx.shadowBlur = 6 * s;
  ctx.shadowOffsetY = 2 * s;
  ctx.fillStyle = selected ? COLORS.blue : "#ffffff";
  ctx.beginPath();
  ctx.roundRect(2 * s, 6 * s, w - 4 * s, h - 16 * s, 14 * s);
  ctx.fill();
  ctx.shadowColor = "transparent";
  const mid = 6 * s + (h - 16 * s) / 2;
  const chip = (x, width, bg, fg, text, weight) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, mid - 15 * s, width, 30 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = font(weight);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + width / 2, mid + s);
  };
  let x = pad;
  chip(x, codeW, COLORS.yellow, COLORS.ink, parts.code, 800);
  x += codeW + gap;
  ctx.fillStyle = selected ? "#ffffff" : COLORS.ink;
  ctx.font = font(600);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(name, x, mid + s);
  x += nameW + gap;
  if (parts.alerts) chip(x, alertW, TONES[parts.tone] ?? TONES.amber, "#ffffff", parts.alerts, 700);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: w / h };
}

export function createSiteLabels(parent) {
  const group = new THREE.Group();
  group.name = "site-labels";
  parent.add(group);
  const labels = new Map(); // id -> { sprite, key, aspect }
  let selectedId = null;
  const world = new THREE.Vector3();

  const draw = (entry) => {
    const { texture, aspect } = drawLabel(entry.parts, entry.id === selectedId);
    entry.sprite.material.map?.dispose();
    entry.sprite.material.map = texture;
    entry.sprite.material.needsUpdate = true;
    entry.aspect = aspect;
    entry.drawnSelected = entry.id === selectedId;
  };

  return {
    group,
    // Cria ou atualiza o selo do prédio; só redesenha se o texto mudou.
    set(building, counts) {
      const parts = labelParts(building, counts);
      const key = labelText(building, counts) + "|" + parts.tone;
      let entry = labels.get(building.id);
      if (!entry) {
        const material = new THREE.SpriteMaterial({ sizeAttenuation: false, fog: false, depthTest: false, depthWrite: false, toneMapped: false, transparent: true });
        const sprite = new THREE.Sprite(material);
        sprite.renderOrder = 20;
        sprite.raycast = () => {}; // o selo não pega clique (o clique é da casca)
        sprite.userData = { buildingId: building.id, text: "" };
        group.add(sprite);
        entry = { id: building.id, sprite, key: null, parts, aspect: 4 };
        labels.set(building.id, entry);
      }
      if (entry.key !== key) {
        entry.key = key;
        entry.parts = parts;
        entry.sprite.userData.text = labelText(building, counts);
        draw(entry);
      }
      entry.y = labelY(building);
      entry.sprite.position.set(building.x ?? 0, entry.y, building.z ?? 0);
    },
    move(id, x, z) {
      const entry = labels.get(id);
      entry?.sprite.position.set(x, entry.y ?? LABEL.y, z);
    },
    setSelected(id) {
      selectedId = id ?? null;
      labels.forEach((entry) => {
        if (entry.drawnSelected !== (entry.id === selectedId)) draw(entry);
      });
    },
    // Esconde o selo daquele prédio (vale também para o update de cada quadro).
    setHidden(id, hidden) {
      const entry = labels.get(id);
      if (!entry) return;
      entry.hidden = !!hidden;
      if (entry.hidden) entry.sprite.visible = false;
    },
    remove(id) {
      const entry = labels.get(id);
      if (!entry) return;
      group.remove(entry.sprite);
      entry.sprite.material.map?.dispose();
      entry.sprite.material.dispose();
      labels.delete(id);
    },
    ids: () => [...labels.keys()],
    spriteOf: (id) => labels.get(id)?.sprite ?? null,
    // Tamanho fixo na tela (LABEL.px de altura) e some além de LABEL.hideBeyond metros da câmera.
    update(camera, viewportHeight) {
      const unit = (LABEL.px / Math.max(1, viewportHeight)) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      labels.forEach((entry) => {
        const { sprite } = entry;
        sprite.getWorldPosition(world);
        sprite.visible = !entry.hidden && camera.position.distanceTo(world) <= LABEL.hideBeyond;
        sprite.scale.set(unit * entry.aspect, unit, 1);
      });
    },
    dispose() {
      [...labels.keys()].forEach((id) => this.remove(id));
      parent.remove(group);
    },
  };
}
