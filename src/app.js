import { initialState, step } from './simulation.js';
import { updateScene, setVisualizationMode, setScenarioVisual } from './scene3d.js';

const $ = (id) => document.getElementById(id);
const scenarios = {
  sensor: {
    title: 'Manipulering av sensoråterkoppling', short: 'Falska mätvärden', icon: '◉',
    path: ['Temperaturgivare', 'Nätverk', 'Regulator'], target: 'sensor',
    effect: 'Regulatorn får fel mätvärde och styr på fel underlag. Underlaget beskriver att kompressorns varvtal kan pendla. Temperaturkurvan visar en förenklad modell av följden, inte ett uppmätt fall. Den här vägen visar kommunikationsmanipulation; dokumentet nämner även analog störning, som segmentering inte säkert stoppar.',
    source: 'Möjlig manipulation av sensoråterkoppling, bland annat genom kommunikation eller störd analog givare.'
  },
  actuator: {
    title: 'Manipulering av ställdon och styrlogik', short: 'Ändrade styrparametrar', icon: '◈',
    path: ['Fjärråtkomst', 'Nätverk', 'Frekvensomriktare'], target: 'compressor',
    effect: 'Kompressorns styrning manipuleras. Modellen visar hur ändrat eller stoppat varvtal påverkar aggregatet och hur kylrummets temperatur därefter kan stiga. Underlaget beskriver även skadliga varvtal och risk för fysisk motorskada.',
    source: 'Ett exponerat gränssnitt eller nätverksåtkomst kan ge möjlighet att ändra frekvensomriktarens parametrar.'
  },
  command: {
    title: 'Kapning av överordnade styrkommandon', short: 'Ändrade styrkommandon', icon: '⇢',
    path: ['Fjärråtkomst', 'Nätverk', 'Regulator', 'Avfrostning'], target: 'controller',
    effect: 'Ett falskt kommando når regleringen. Som ett tydligt undervisningsexempel förlängs avfrostningen och temperaturen börjar stiga. Dokumentets notering om det franska fallet är osäker, så detta visas inte som en bekräftad rekonstruktion.',
    source: 'Överordnade styrkommandon kan förfalskas via externa anslutningar med bristande skydd.'
  }
};

const stageInfo = {
  architecture: {
    kicker: 'DEL 01 · ARKITEKTUR', title: 'Så hänger systemet ihop',
    copy: 'Lär dig vilka delar kylsystemet består av och hur mätvärden och styrsignaler rör sig mellan dem.',
    status: 'LÄRANDEMÅL', scene: 'SYSTEMÖVERSIKT',
    subtitle: 'Klicka på en del av modellen för att läsa om dess funktion.'
  },
  attack: {
    kicker: 'DEL 02 · ANGREPP', title: 'Tre sätt att påverka systemet',
    copy: 'Välj ett angrepp, följ stegen och se reaktionen i kylrummet.',
    status: 'SIMULERA', scene: 'ANGREPPSSIMULERING',
    subtitle: 'Rött markerar målet. Den pulserande linjen visar den simulerade angreppsvägen.'
  },
  secure: {
    kicker: 'DEL 03 · FÖRBÄTTRA SÄKERHETEN', title: 'Bygg skydd och testa igen',
    copy: 'Lär dig hur en säkrare arkitektur och konkreta åtgärder begränsar åtkomst. Prova samma valda scenario igen.',
    status: 'JÄMFÖR FÖRE / EFTER', scene: 'SKYDDAD ARKITEKTUR',
    subtitle: 'Grönt visar var ett aktivt skydd begränsar vägen.'
  }
};

const freshState = (security) => ({
  ...initialState(), alarmEnabled: true, operatingMode: 'Kylning', monitorAlarm: false,
  incident: '', routeState: 'idle', attackScenario: null, blockedAt: null,
  history: Array(42).fill(4), attackTicks: 0, attackProgress: 0, attackApplied: false,
  sensorInput: 1, reportedSensorTemperature: null, compressorSpeed: 70, speedInput: 20,
  intendedCommand: 'Kylning', receivedCommand: 'Kylning', actuatorTarget: 'vfd', communicationLink: 'DCS/HMI → nätverk',
  security: security || {auth: true, remote: true, segment: true, updates: true, monitor: true}
});
let state = freshState(), currentStage = 'architecture', selectedScenario = 'sensor';
let attackRunToken=0;

function fmt(n) { return Number(n).toLocaleString('sv-SE', {minimumFractionDigits: 1, maximumFractionDigits: 1}); }

function renderChart() {
  const c = $('chart'), r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  if (!r.width) return;
  c.width = Math.round(r.width*d); c.height = Math.round(r.height*d);
  const x = c.getContext('2d'); x.scale(d,d);
  const w=r.width,h=r.height,y=v=>h-(v/9)*h;
  x.fillStyle='#15372d'; x.fillRect(0,y(5),w,y(2)-y(5));
  x.strokeStyle='#304344'; x.lineWidth=1; x.setLineDash([3,4]);
  [2,5].forEach(v=>{x.beginPath();x.moveTo(0,y(v));x.lineTo(w,y(v));x.stroke();}); x.setLineDash([]);
  x.beginPath(); state.history.forEach((v,i)=>{const px=i/(state.history.length-1)*w;i?x.lineTo(px,y(v)):x.moveTo(px,y(v));});
  x.strokeStyle=state.temperature>5?'#ed8f6e':state.attackScenario==='sensor'?'#ecc06f':'#55cb97'; x.lineWidth=2; x.stroke();
}

function status() {
  if(state.routeState==='blocked') return {label:'ANGREPP STOPPAT',kind:'normal',mode:`Skydd vid ${state.blockedAt==='network'?'nätverksgränsen':state.blockedAt==='remote'?'fjärråtkomsten':'komponenten'}`};
  if (state.attackScenario==='sensor'&&state.attackApplied) return {label:'MÄTDATA MANIPULERAS',kind:'warning',mode:'Kompressorn reglerar instabilt'};
  if (state.compressorStopped) return {label:'KOMPRESSOR STOPPAD',kind:'critical',mode:'Kylning har upphört'};
  if (state.attackScenario==='actuator'&&state.attackApplied&&state.compressorSpeed<40) return {label:'STYRNING ÄNDRAD',kind:'warning',mode:`Kompressor ${fmt(state.compressorSpeed)} % · kylningen minskar`};
  if (!state.alarmEnabled && state.temperature>5) return {label:'LARM AV · TEMPERATURAVVIKELSE',kind:'critical',mode:'Avvikelsen visas inte av larmet'};
  if (state.defrost) return {label:'AVFROSTNING PÅGÅR',kind:'warning',mode:'Värmeelement påverkar temperaturen'};
  if (state.temperature>5) return {label:'TEMPERATURLARM',kind:'critical',mode:'Kontrollera kylning och driftläge'};
  return {label:'NORMAL DRIFT',kind:'normal',mode:'Kylning regleras'};
}

function renderTelemetry() {
  const s=status(); $('temperature').textContent=fmt(state.temperature); $('target-label').textContent=`${fmt(state.target)} °C`;
  $('status-text').textContent=s.label; $('status-text').parentElement.className=`system-status ${s.kind}`;
  $('mode-readout').textContent=s.mode; $('alarm-label').textContent=state.alarmEnabled?'LARM AKTIVT':'LARM AV';
  $('alarm-chip').className=`alarm-chip ${state.alarmEnabled?'':'off'}`;
  $('alarm-chip').title=state.alarmEnabled?'Temperaturlarm är aktivt':'Larmet är avstängt i simuleringen';
  renderChart();
}

const explanations = {
  sensor:{icon:'◉',title:'Temperatursensor',description:'Sensorn mäter temperaturen och skickar ett mätvärde till regulatorn. Den fattar inte själv beslut.',location:'I kylrummet · T-01',role:'MÄTER'},
  sensor_return:{icon:'◉',title:'Returluftgivare',description:'Mäter luften på väg tillbaka mot förångaren. Sensorer rapporterar värden; de fattar inte själva beslut.',location:'Vid förångaren · T-02',role:'MÄTER'},
  controller:{icon:'▣',title:'Regulator / styrenhet',description:'Jämför sensorvärden med inställningarna och skickar styrsignaler till kylsystemets delar.',location:'Styrskåp · C-04',role:'FATTAR BESLUT'},
  compressor:{icon:'◈',title:'Kompressor och kondensor',description:'Kompressorn cirkulerar köldmediet. Kondensorn lämnar värmen till omgivningen.',location:'Utanför kylrummet · K-04',role:'KYLKRETS'},
  evaporator:{icon:'❄',title:'Förångare och fläktar',description:'Förångaren tar upp värme. Fläktarna sprider den kalla luften i kylrummet.',location:'Övre bakvägg',role:'KYLNING'},
  defrost:{icon:'♨',title:'Avfrostningsvärmare',description:'Värmeelementet smälter frost som byggts upp. Under avfrostning stiger temperaturen tillfälligt.',location:'Under förångaren',role:'STÄLLDON'},
  actuator:{icon:'⇢',title:'Elektronisk ventil',description:'Regulatorn skickar en signal som öppnar eller stänger ventilen. Ställdonet utför åtgärden.',location:'Köldmedierör · förångare',role:'STÄLLDON'},
  alarm:{icon:'◉',title:'Dörr- och temperaturlarm',description:'Larmet uppmärksammar personal när temperaturen lämnar gränsvärden eller dörren står öppen för länge.',location:'Vid dörrkarmen',role:'VARNAR'},
  network:{icon:'⌁',title:'Butikens nätverk',description:'Förbinder sensorer, regulatorer och systemhanterare. Segmentering kan begränsa vilka delar som kan nå varandra.',location:'Nätverksgräns · OT',role:'FÖRBINDER'},
  cloud:{icon:'☁',title:'Molntjänst',description:'Kan samla och analysera data från flera butiker. Den externa anslutningen behöver skyddas.',location:'Extern tjänst · simulerad nod',role:'SAMORDNAR'},
  remote:{icon:'↗',title:'Fjärråtkomst',description:'Gör att behörig personal kan se larm och ändra inställningar på distans.',location:'Utanför butikens nät',role:'FJÄRRÅTKOMST'}
};
function setInspector(component) {
  if(!component)return;
  $('component-icon').textContent=component.icon||'◉'; $('component-name').textContent=component.title||'Systemkomponent';
  $('component-description').textContent=component.description||'Den här delen samverkar med kylsystemets övriga komponenter.';
  $('component-location').textContent=component.location||'IoT-arkitektur'; $('component-role').textContent=component.role||'SYSTEMDEL';
  $('inspector').classList.add('has-selection');
}

function flowList() {
  return `<div class="architecture-flow" aria-label="Informations- och styrflöde">
    <div class="flow-step"><span class="flow-number">1</span><div><b>Sensorer mäter</b><small>Temperatur och andra värden</small></div><em>MÄTDATA ↑</em></div><i class="flow-arrow">↓</i>
    <div class="flow-step"><span class="flow-number">2</span><div><b>Regulatorn beslutar</b><small>Jämför med systemets inställningar</small></div><em>LOKALT BESLUT</em></div><i class="flow-arrow">↓</i>
    <div class="flow-step"><span class="flow-number">3</span><div><b>Ställdon agerar</b><small>Ventil, fläkt eller värmeelement</small></div><em>STYRSIGNAL ↓</em></div>
    <div class="flow-side"><span>Butiksnätverk ↔ systemhanterare ↔ molntjänst</span><span>Fjärråtkomst kan visa larm och ändra inställningar</span></div>
  </div><p class="scenario-note">Nätverk, moln och fjärråtkomst visas som konceptuella noder i den lokala modellen.</p>`;
}

function scenarioCards() {
  return `<div class="attack-options" role="group" aria-label="Välj attackscenario">${Object.entries(scenarios).map(([id,s])=>
    `<button class="scenario-card ${id===selectedScenario?'selected':''}" type="button" data-scenario="${id}" aria-pressed="${id===selectedScenario}"><span class="scenario-icon">${s.icon}</span><span><b>${s.title}</b><small>${({sensor:'Fel mätvärde skickas till regulatorn.',actuator:'Kompressorns styrvärde ändras.',command:'Ett annat styrkommando skickas.'})[id]}</small></span><i>${id===selectedScenario?'VALD':'VÄLJ'}</i></button>`).join('')}</div>
    ${attackControlsMarkup()}
    ${attackTimelineMarkup()}
    <div class="attack-actions"><button id="run-scenario" class="attempt-button danger-button" ${state.attackProgress>0||selectedScenario==='command'&&state.receivedCommand==='Kylning'?'disabled':''}>▷ Starta simuleringen</button><button id="reset-scenario" class="attempt-button reset-attack">↻ Prova igen</button></div>
    ${state.attackProgress>=4?reflectionMarkup():''}`;
}

function attackControlsMarkup(){
  if(selectedScenario==='sensor')return `<div class="game-control"><div class="game-control-heading"><b>1 · Ändra mätvärdet</b><span>GIVARE</span></div><p>Välj vad den manipulerade givaren rapporterar.</p><div class="signal-pair"><div><small>Verklig temperatur</small><b id="attack-actual-temperature">${fmt(state.temperature)} °C</b></div><div class="signal-spoof"><small>Givaren rapporterar</small><b><output id="sensor-input-output">${fmt(state.sensorInput)}</output> °C</b></div></div><label class="range-control">Givarens simulerade värde <input type="range" min="-2" max="9" step="0.5" value="${state.sensorInput}" data-attack-input="sensor" aria-label="Simulerat temperaturvärde från sensorn"><span><i>-2 °C</i><i>9 °C</i></span></label></div>`;
  if(selectedScenario==='actuator')return `<div class="game-control"><div class="game-control-heading"><b>1 · Ändra kompressorns styrvärde</b><span>STÄLLDON</span></div><p>Välj ett nytt simulerat varvtal för kompressorn.</p><div class="signal-pair"><div><small>Nuvarande varvtal</small><b id="current-speed">${fmt(state.compressorSpeed)} %</b></div><div class="signal-spoof"><small>Nytt varvtal</small><b><output id="speed-input-output">${fmt(state.speedInput)}</output> %</b></div></div><label class="range-control">Kompressorns simulerade varvtal <input type="range" min="0" max="100" step="5" value="${state.speedInput}" data-attack-input="speed" aria-label="Ändrat kompressorvarvtal"><span><i>0 % · stopp</i><i>100 %</i></span></label></div>`;
  return `<div class="game-control"><div class="game-control-heading"><b>1 · Ändra styrkommandot</b><span>STYRENHET</span></div><p>Byt ut kylning mot det simulerade avfrostningskommandot.</p><label class="command-control">Styrenheten får<select data-attack-input="command" aria-label="Simulerat styrkommando"><option value="Kylning" ${state.receivedCommand==='Kylning'?'selected':''}>Kylning · normalt</option><option value="Förläng avfrostning" ${state.receivedCommand==='Förläng avfrostning'?'selected':''}>Förläng avfrostning · ändrat</option></select></label><div class="command-compare"><span>Avsett <b>Kylning</b></span><i>→</i><span>Modellens kommando <b id="received-command">${state.receivedCommand}</b></span></div></div>`;
}

function attackTimelineMarkup(){
  const steps={
    sensor:[['Fel mätvärde','Givaren rapporterar ett annat värde.'],['Regleringen ändras','Styrenheten styr efter felaktiga data.'],['Kylrummet påverkas','Kompressorn reagerar och temperaturen ändras.']],
    actuator:[['Styrvärde ändras','Nytt varvtal skickas till kompressorn.'],['Kompressorn reagerar','Den saktar in eller stannar.'],['Kylrummet påverkas','Minskad kylning gör temperaturen stiga.']],
    command:[['Kommando ändras','Kylning ersätts med avfrostning.'],['Styrenheten reagerar','Det ändrade kommandot går vidare.'],['Kylrummet påverkas','Värmeelementet startar och temperaturen stiger.']]
  }[selectedScenario];
  return `<div class="attack-chain" aria-label="Tre steg i angreppssimuleringen"><div class="chain-heading"><b>Följ i 3D</b><span>ANGREPP → SYSTEM → KYLRUM</span></div>${steps.map(([title,copy],i)=>{const done=state.attackProgress>i+1;const active=state.attackProgress===i+1;return `<div class="chain-step ${done?'done':''} ${active?'current':''}"><span class="chain-index">${done?'✓':i+1}</span><div><b>${title}</b><small>${copy}</small></div><em>${done?'KLAR':active?'NU':'NÄSTA'}</em></div>`;}).join('')}</div>`;
}

function reflectionMarkup(){
  const questions={sensor:'Vad händer när styrenheten får fel temperaturvärde?',actuator:'Hur påverkas kylningen när kompressorns varvtal sänks?',command:'Vilken del värmer kylrummet när avfrostningen förlängs?'};
  return `<div class="attack-reflection"><b>Fundera</b><span>${questions[selectedScenario]}</span></div>`;
}

function switchControl(key,label,detail) {
  return `<div class="switch-row"><div class="switch-text"><b>${label}</b><small>${detail}</small></div><button class="switch" type="button" role="switch" aria-checked="${state.security[key]}" data-security="${key}" aria-label="${label}"><span></span></button></div>`;
}
function securePanel() {
  const chosen=scenarios[selectedScenario];
  return `<div class="secure-layout"><div class="secure-architecture"><b>Skyddad systemväg</b><div class="secure-nodes"><span>Fjärråtkomst</span><i>→</i><span class="guard-node">Säkerhetsgräns</span><i>→</i><span>Separat OT-nät</span><i>→</i><span>Styrenhet & ställdon</span></div><small>Behörighet begränsas till nödvändiga funktioner.</small></div>
    <div class="protection-list">${switchControl('auth','Stark autentisering','Kontrollerar vem som ansluter.')}${switchControl('remote','Begränsad fjärråtkomst','Tillåt bara godkända anslutningar.')}${switchControl('segment','Nätverkssegmentering','Begränsar vägar mellan nätverksdelar.')}${switchControl('updates','Säkerhetsuppdateringar','Åtgärdar kända sårbarheter.')}${switchControl('monitor','Övervakning och loggning','Upptäcker och sparar avvikelser; stoppar inte ensam angrepp.')}</div></div>
    <div class="repeat-scenario"><span>Valt scenario: <b>${chosen.title}</b></span><button id="run-scenario" class="attempt-button">▷ Upprepa försöket med skydden</button></div>
    ${resultMarkup()}
    <p class="scenario-note">Slå av och på skydden och jämför med angreppsdelen. Ett skydd stoppar bara angreppsvägar som det faktiskt kan påverka.</p>`;
}
function resultMarkup() {
  if(!state.incident)return '';
  return `<div class="attack-log ${state.routeState==='blocked'?'blocked':''}" role="status" aria-live="polite"><b>${state.routeState==='blocked'?'FÖRSÖKET STOPPAT VID':'SIMULERAT UTFALL'}</b><p>${state.incident}</p></div>`;
}
function sceneAttackId(){return state.attackScenario==='actuator'&&state.actuatorTarget==='plc'?'actuatorPlc':state.attackScenario;}

function renderStage() {
  const info=stageInfo[currentStage];
  document.querySelectorAll('.step-button').forEach(b=>{b.classList.toggle('active',b.dataset.step===currentStage);if(b.dataset.step===currentStage)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
  $('panel-kicker').textContent=info.kicker; $('panel-title').textContent=info.title; $('panel-copy').textContent=info.copy;
  $('step-status').textContent=info.status; $('scene-kicker').textContent=info.scene; $('scene-subtitle').textContent=info.subtitle;
  document.querySelector('.scene-viewport').dataset.mode=currentStage;
  $('dynamic-panel').innerHTML=currentStage==='architecture'?flowList():currentStage==='attack'?scenarioCards():securePanel();
  setVisualizationMode(currentStage,state.security);
  setScenarioVisual({scenario:sceneAttackId(),status:state.routeState,blockedAt:state.blockedAt});
  renderTelemetry();
}

function render() {
  renderTelemetry();
  updateAttackReadouts();
  updateScene({temperature:state.temperature,defrost:state.defrost,alarmEnabled:state.alarmEnabled,compressorStopped:state.compressorStopped,compressorSpeed:state.compressorSpeed,sensorSpoofed:state.attackScenario==='sensor'&&state.attackApplied,attackScenario:state.attackScenario,attackApplied:state.attackApplied});
  setScenarioVisual({scenario:sceneAttackId(),status:state.routeState,blockedAt:state.blockedAt});
  $('scene-signal').hidden=!state.attackScenario||state.routeState==='idle';
  if(!$('scene-signal').hidden) {
    const s=scenarios[state.attackScenario];
    $('scene-signal').className=`scene-signal ${state.routeState==='blocked'?'protected':'attacked'}`;
    const stopNames={remote:'FJÄRRÅTKOMST',network:'NÄTVERKSGRÄNS',compressor:'KOMPRESSOR'};
    $('scene-signal').textContent=state.routeState==='blocked'?`STOPPAD VID · ${stopNames[state.blockedAt]||'SKYDDSGRÄNS'}`:`ANGREPP · ${s.title.toUpperCase()}`;
  }
}

function resetScenarioState(preserveSecurity=true) {
  attackRunToken++;
  state=freshState(preserveSecurity?state.security:undefined);
}
function setStage(stage) {
  if(stage===currentStage)return;
  const security=state.security;
  const inputs=currentAttackInputs();
  resetScenarioState(true); state.security=security;Object.assign(state,inputs);
  currentStage=stage; renderStage(); render();document.querySelector('.control-rail').scrollTop=0;
}
function currentAttackInputs(){return {sensorInput:state.sensorInput,speedInput:state.speedInput,receivedCommand:state.receivedCommand,actuatorTarget:state.actuatorTarget,communicationLink:state.communicationLink};}

function protectionForAttack() {
  const s=state.security;
  if(selectedScenario==='sensor') {
    if(s.segment)return {label:'Nätverkssegmentering',at:'network',routeStop:'network'};
    return null;
  }
  if(selectedScenario==='actuator') {
    if(s.auth)return {label:'Stark autentisering',at:'remote',routeStop:'remote'};
    if(s.remote)return {label:'Begränsad fjärråtkomst',at:'remote',routeStop:'remote'};
    if(s.segment)return {label:'Nätverkssegmentering',at:'network',routeStop:'network'};
    if(s.updates)return {label:'Säkerhetsuppdatering',at:'compressor',routeStop:'compressor'};
    return null;
  }
  if(s.auth)return {label:'Stark autentisering',at:'remote',routeStop:'remote'};
  if(s.remote)return {label:'Begränsad fjärråtkomst',at:'remote',routeStop:'remote'};
  if(s.segment)return {label:'Nätverkssegmentering',at:'network',routeStop:'network'};
  return null;
}

function runScenario() {
  const scenario=scenarios[selectedScenario];
  if(currentStage!=='secure'){
    if(selectedScenario==='command'&&state.receivedCommand==='Kylning')return;
    beginInteractiveAttack();return;
  }
  const inputs=currentAttackInputs();state=freshState(state.security);Object.assign(state,inputs);state.attackScenario=selectedScenario; state.attackTicks=0;
  const blocker=protectionForAttack();
  if(blocker) {
    state.routeState='blocked'; state.blockedAt=blocker.at;
    state.incident=`${blocker.label} hindrar den valda angreppsvägen vid ${blocker.at==='remote'?'fjärråtkomsten':blocker.at==='network'?'nätverksgränsen':'den sårbara komponenten'}. Styrenhetens inställningar ändras inte. ${state.security.monitor?'Händelsen registreras i loggen.':''}`;
  } else {
    state.routeState='attack'; state.blockedAt=null;
    applyAttack(selectedScenario);
    state.incident=`Inget valt förebyggande skydd stoppade försöket. ${state.security.monitor?'Övervakningen upptäcker och loggar avvikelsen men stoppar inte kommandot.':''} ${scenario.effect}`;
  }
  renderStage(); render();
}

function applyAttack(id) {
  state.attackScenario=id; state.attackApplied=true; state.compressorStopped=false;
  if(id==='sensor') {
    state.reportedSensorTemperature=state.sensorInput;
    state.compressorSpeed=state.sensorInput<state.temperature?20:95;
    state.operatingMode='Reglerar efter manipulerad givare'; state.alarmEnabled=true;
  }
  if(id==='actuator') {
    state.compressorSpeed=state.speedInput;state.compressorStopped=state.speedInput===0;
    state.operatingMode=`${state.actuatorTarget==='vfd'?'Frekvensomriktare':'PLC-styrning'} · ${state.speedInput} %`;
  }
  if(id==='command') {
    state.receivedCommand='Förläng avfrostning';state.defrost=true;state.operatingMode='Förlängd avfrostning';
  }
}

function beginInteractiveAttack(){
  const choice=currentAttackInputs();
  const token=++attackRunToken;
  state=freshState(state.security);Object.assign(state,choice);
  state.attackScenario=selectedScenario;state.routeState='attack';state.attackProgress=1;state.attackTicks=0;
  if(selectedScenario==='sensor')state.reportedSensorTemperature=state.sensorInput;
  renderStage();render();
  const progress=(value,apply=false,finish=false)=>{
    if(token!==attackRunToken)return;
    state.attackProgress=value;
    if(apply)applyAttack(selectedScenario);
    if(finish){
      const readout=fmt(state.reportedSensorTemperature??state.sensorInput);
      const speed=fmt(state.compressorSpeed);
      state.incident=selectedScenario==='sensor'
        ?`Styrenheten reglerar efter ${readout} °C från givaren medan den verkliga temperaturen visas separat. Kompressorns varvtal ändras och den verkliga temperaturen följer efter i den förenklade modellen.`
        :selectedScenario==='actuator'
          ?`Den simulerade frekvensomriktaren har ändrats till ${speed} %. Kompressorn reagerar med ändrad rotation${state.compressorStopped?' och stannar':''}; kylningen minskar och rumstemperaturen kan stiga.`
          :`Operatörspanelens avsedda kylkommando har ersatts med ”Förläng avfrostning”. Värmeelementet startar och rumstemperaturen stiger i detta pedagogiska exempel.`;
    }
    renderStage();render();
  };
  setTimeout(()=>progress(2),750);
  setTimeout(()=>progress(3,true),1500);
  setTimeout(()=>progress(5,false,true),2250);
}

function updateAttackReadouts(){
  const actual=$('attack-actual-temperature');if(actual)actual.textContent=`${fmt(state.temperature)} °C`;
  const sensor=$('sensor-input-output');if(sensor)sensor.textContent=fmt(state.sensorInput);
  const speed=$('speed-input-output');if(speed)speed.textContent=fmt(state.speedInput);
  const currentSpeed=$('current-speed');if(currentSpeed)currentSpeed.textContent=`${fmt(state.compressorSpeed)} %`;
  const received=$('received-command');if(received)received.textContent=state.receivedCommand;
  const speedLabel=$('speed-control-label');if(speedLabel)speedLabel.textContent=state.actuatorTarget==='vfd'?'Kompressorns simulerade varvtal':'PLC: simulerad kylbegäran';
  const run=$('run-scenario');if(run&&currentStage==='attack')run.disabled=state.attackProgress>0||selectedScenario==='command'&&state.receivedCommand==='Kylning';
}

document.querySelectorAll('.step-button').forEach(button=>button.addEventListener('click',()=>setStage(button.dataset.step)));
const dynamicPanel=$('dynamic-panel');
dynamicPanel.addEventListener('input',event=>{
  const control=event.target.closest('[data-attack-input]');if(!control)return;
  if(control.dataset.attackInput==='sensor')state.sensorInput=Number(control.value);
  if(control.dataset.attackInput==='speed')state.speedInput=Number(control.value);
  if(control.dataset.attackInput==='command')state.receivedCommand=control.value;
  if(control.dataset.attackInput==='actuator-target')state.actuatorTarget=control.value;
  if(control.dataset.attackInput==='communication-link')state.communicationLink=control.value;
  updateAttackReadouts();
});
dynamicPanel.addEventListener('click',event=>{
  const scenarioButton=event.target.closest('[data-scenario]');
  if(scenarioButton) { attackRunToken++;selectedScenario=scenarioButton.dataset.scenario; const security=state.security; state=freshState(security); renderStage(); render();document.querySelector('.control-rail').scrollTop=0;return; }
  const sw=event.target.closest('[data-security]');
  if(sw) { const key=sw.dataset.security; state.security={...state.security,[key]:!state.security[key]}; renderStage(); render(); return; }
  if(event.target.closest('#reset-scenario')) { attackRunToken++;const security=state.security;state=freshState(security);renderStage();render();document.querySelector('.control-rail').scrollTop=0;return; }
  if(event.target.closest('#run-scenario')) { runScenario(); }
});

document.querySelector('#scene-reset').addEventListener('click',()=>window.dispatchEvent(new CustomEvent('kylvakt:reset-view')));
document.querySelector('#show-flow').addEventListener('click',()=>{
  setInspector({icon:'↗',title:'Informationsflödet',description:'Sensorer skickar mätvärden till regulatorn. Regulatorn fattar beslut och skickar signaler till ställdonen. Nätverket förbinder systemets delar med varandra.',location:'Sensor → regulator → ställdon',role:'MÄTDATA UPP · STYRSIGNAL NED'});
});
window.addEventListener('kylvakt:component',event=>{const key=event.detail?.id;if(explanations[key])setInspector(explanations[key]);});
window.addEventListener('resize',renderChart);
setInterval(()=>{state=step(state);render();},1000);
setInterval(()=>{$('clock').textContent=new Date().toLocaleTimeString('sv-SE');},1000);
renderStage(); render();
