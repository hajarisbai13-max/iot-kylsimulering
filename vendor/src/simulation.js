export const initialState = () => ({ temperature: 4, target: 4, defrost: false, doorOpen: false, running: true, history: Array(32).fill(4), ticks: 0 });

export function step(state) {
  if (!state.running) return state;
  const next = { ...state, ticks: state.ticks + 1 };
  // Deliberately simple teaching model: each tick represents a short simulated interval.
  const desired = state.defrost ? 7.2 : state.doorOpen ? 6.4 : state.target;
  const rate = state.defrost ? 0.13 : state.doorOpen ? 0.09 : 0.045;
  const noise = (Math.random() - 0.5) * 0.06;
  next.temperature = Math.max(-2, Math.min(9, state.temperature + (desired - state.temperature) * rate + noise));
  next.history = [...state.history.slice(1), next.temperature];
  return next;
}

export function statusFor(state) {
  if (state.defrost) return { title: 'Avfrostning pågår', detail: 'Värmeelementet höjer temperaturen tillfälligt.', kind: 'warning' };
  if (state.temperature > 5) return { title: 'Temperaturen är för hög', detail: 'Kontrollera dörren och kylens driftläge.', kind: 'warning' };
  if (state.doorOpen) return { title: 'Dörren är öppen', detail: 'Kall luft läcker ut och temperaturen stiger.', kind: 'warning' };
  return { title: 'Fungerar normalt', detail: 'Alla värden ligger inom förväntat intervall.', kind: 'normal' };
}
