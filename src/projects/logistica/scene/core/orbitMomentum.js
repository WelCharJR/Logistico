// Girar a câmera arrastando: o ângulo segue o dedo/mouse 1:1 e, ao soltar, continua com a
// velocidade do gesto e desacelera (a cena aproxima o ângulo do destino a DAMPING por segundo,
// então destino = ângulo + velocidade / DAMPING faz a câmera sair na mesma velocidade do gesto).
export const ORBIT = { damping: 5, window: 80, maxCoast: Math.PI / 2 };

// Média da velocidade (rad/ms) nos últimos ORBIT.window ms de movimento.
export function trackVelocity(samples, delta, time) {
  const next = [...samples.filter((s) => time - s.time <= ORBIT.window), { delta, time }];
  return next;
}

export function velocityOf(samples, now) {
  const recent = samples.filter((s) => now - s.time <= ORBIT.window);
  if (recent.length < 2) return 0; // parou antes de soltar: sem embalo
  const span = Math.max(16, recent[recent.length - 1].time - recent[0].time);
  return recent.slice(1).reduce((sum, s) => sum + s.delta, 0) / span;
}

// Destino do ângulo ao soltar.
export function releaseGoal(angle, velocityPerMs) {
  const coast = (velocityPerMs * 1000) / ORBIT.damping;
  return angle + Math.max(-ORBIT.maxCoast, Math.min(ORBIT.maxCoast, coast));
}
