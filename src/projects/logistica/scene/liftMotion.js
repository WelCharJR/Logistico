// Pegar e soltar kanbans, e a abertura do projeto (áreas sobem do chão, kanbans caem no lugar).
// Funções puras do tempo; a cena só aplica a altura (y) em cada quadro.
import { easeOut } from "./hoverMotion.js";

export const LIFT = { height: 0.35, upMs: 140, downMs: 340, contact: 0.62, bounce: 0.1 };
export const INTRO = { riseFrom: -1.2, riseMs: 480, dropFrom: 1.6, dropMs: 520, areaStep: 80, kanbanStep: 50, kanbansAfter: 220, maxSpread: 700 };

// Queda: acelera até tocar o chão (em contact) e dá um quique baixo.
export function fallY(t, from) {
  if (t >= 1) return 0;
  if (t <= 0) return from;
  if (t < LIFT.contact) return from * (1 - (t / LIFT.contact) ** 2);
  const u = (t - LIFT.contact) / (1 - LIFT.contact);
  return from * LIFT.bounce * 4 * u * (1 - u);
}

// Movimento de pegar/soltar: { kind: "up" | "down", from, start }. Retoma de onde estiver.
export function lift(kind, currentY, now) {
  return { kind, from: currentY, start: now };
}
export function liftY(state, now) {
  if (!state) return 0;
  const elapsed = now - state.start;
  if (state.kind === "up") {
    const t = Math.min(1, elapsed / LIFT.upMs);
    return state.from + (LIFT.height - state.from) * easeOut(t);
  }
  // cai do ponto em que estava; quanto mais baixo, mais rápido chega
  const ms = LIFT.downMs * Math.sqrt(Math.max(0.05, state.from / LIFT.height));
  return fallY(elapsed / ms, state.from);
}
export const liftDone = (state, now) => !state || (state.kind === "down" && liftY(state, now) === 0 && now - state.start > 0);

// Atrasos da abertura: um a um, com leve variação (não fica mecânico) e um teto total, para
// muitos itens não demorarem mais.
export function introDelays(count, step, maxSpread = INTRO.maxSpread) {
  const each = count > 1 ? Math.min(step, maxSpread / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => Math.round(i * each + (i ? ((i * 37) % 11) - 5 : 0) * (each / step)));
}
export function introRiseY(elapsed) {
  if (elapsed <= 0) return INTRO.riseFrom;
  return INTRO.riseFrom * (1 - easeOut(Math.min(1, elapsed / INTRO.riseMs)));
}
export function introDropY(elapsed) {
  if (elapsed <= 0) return INTRO.dropFrom;
  return fallY(elapsed / INTRO.dropMs, INTRO.dropFrom);
}
// Ordem: das mais próximas do canto de entrada (frente/esquerda) para o fundo.
export const introOrder = (items, x, z) => [...items].sort((a, b) => x(a) + z(a) * 0.6 - (x(b) + z(b) * 0.6));
