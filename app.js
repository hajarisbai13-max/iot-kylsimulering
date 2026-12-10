import { initialState, step, statusFor } from './simulation.js';

let state = initialState();
let protectedMode = false;
const $ = (id) => document.getElementById(id);
const temperature = $('temperature');
const target = $('target');
const targetOutput = $('target-output');
const toggle = (id, key) => {
  const button = $(id);
  button.addEventListener('click', () => { state = { ...state, [key]: !state[key] }; render(); });
};

function format(value) { return value.toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }

function drawChart() {
  const canvas = $('chart');
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, rect.width * scale); canvas.height = Math.max(1, rect.height * scale);
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale);
  const w = rect.width, h = rect.height, min = -1, max = 8;
  const y = (v) => h - ((v - min) / (max - min)) * h;
  // Comfortable operating band
  ctx.fillStyle = '#f1f8f3'; ctx.fillRect(0, y(5), w, y(2) - y(5));
  ctx.strokeStyle = '#e8eeea'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
  [2, 5].forEach(v => { ctx.beginPath(); ctx.moveTo(0, y(v)); ctx.lineTo(w, y(v)); ctx.stroke(); });
  ctx.setLineDash([]);
  const points = state.history;
  ctx.beginPath(); points.forEach((v, i) => { const x = (i / (points.length - 1)) * w; i ? ctx.lineTo(x, y(v)) : ctx.moveTo(x, y(v)); });
  ctx.lineWidth = 2; ctx.strokeStyle = state.temperature > 5 ? '#d4874c' : '#21836a'; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  const grad = ctx.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#27886e20'); grad.addColorStop(1, '#27886e00');
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
}

function render() {
  temperature.textContent = format(state.temperature);
  $('target-label').textContent = `${format(state.target)} °C`;
  target.value = state.target; targetOutput.textContent = `${format(state.target)} °C`;
  const pct = ((state.target + 2) / 10) * 100;
  $('range-fill').style.width = `${pct}%`; $('range-marker').style.left = `${pct}%`;
  [['defrost-toggle', 'defrost'], ['door-toggle', 'doorOpen']].forEach(([id, key]) => $(id).setAttribute('aria-checked', String(state[key])));
  const status = statusFor(state);
  $('status-text').textContent = status.title; $('status-detail').textContent = status.detail;
  $('status-text').style.color = status.kind === 'warning' ? '#a66b30' : '';
  $('status-icon').textContent = status.kind === 'warning' ? '!' : '✓';
  $('status-icon').className = `status-icon ${status.kind}`;
  $('run-button').innerHTML = state.running ? '<span>Ⅱ</span> Pausa simulering' : '<span>▶</span> Fortsätt simulering';
  $('trend-text').textContent = state.defrost ? 'Temperaturen stiger' : state.doorOpen ? 'Temperaturen stiger' : Math.abs(state.temperature - state.target) < .3 ? 'Stabil temperatur' : 'Reglerar mot måltemperatur';
  drawChart();
}

target.addEventListener('input', () => { state = { ...state, target: Number(target.value) }; render(); });
toggle('defrost-toggle', 'defrost'); toggle('door-toggle', 'doorOpen');
$('run-button').addEventListener('click', () => { state = { ...state, running: !state.running }; render(); });
$('reset-button').addEventListener('click', () => { state = initialState(); render(); });
$('unprotected-mode').addEventListener('click', () => setMode(false));
$('protected-mode').addEventListener('click', () => setMode(true));
$('attack-button').addEventListener('click', () => {
  const result = $('scenario-result');
  if (protectedMode) {
    result.className = 'scenario-result blocked';
    $('result-text').textContent = 'Åtkomst nekad. Skydden stoppar kommandot innan det når styrenheten. Temperaturen påverkas inte.';
  } else {
    state = { ...state, defrost: true };
    render();
    result.className = 'scenario-result succeeded';
    $('result-text').textContent = 'Simulerad obehörig åtkomst lyckades: avfrostning aktiverades. Följ temperaturkurvan när den stiger.';
  }
});

function setMode(isProtected) {
  protectedMode = isProtected;
  $('unprotected-mode').classList.toggle('active', !isProtected);
  $('protected-mode').classList.toggle('active', isProtected);
  $('unprotected-mode').setAttribute('aria-pressed', String(!isProtected));
  $('protected-mode').setAttribute('aria-pressed', String(isProtected));
  $('scenario-heading').textContent = isProtected ? 'Fjärrpanelen skyddas av flera säkerhetslager' : 'Fjärrpanelen saknar tillräckligt skydd';
  $('scenario-description').textContent = isProtected ? 'Ett kommando kontrolleras innan styrenheten tillåter en ändring.' : 'I den här förenklade modellen kan ett obehörigt kommando nå styrenheten.';
  $('protections').classList.toggle('visible', isProtected);
  const result = $('scenario-result'); result.className = 'scenario-result';
  $('result-text').textContent = isProtected ? 'Skyddat läge valt. Starta försöket för att se säkerhetskontrollerna stoppa kommandot.' : 'Oskyddat läge valt. Starta försöket för att se hur en inställning kan ändras.';
}
window.addEventListener('resize', drawChart);
setInterval(() => { state = step(state); render(); }, 1200);
setInterval(() => { $('clock').textContent = new Date().toLocaleTimeString('sv-SE'); }, 1000);
render();
