export const initialState = () => ({
  temperature: 4, target: 4, defrost: false, doorOpen: false, running: true,
  history: Array(42).fill(4), ticks: 0, compressorStopped: false,
  attackScenario: null, attackTicks: 0, attackApplied: false, compressorSpeed: 70,
  sensorInput: 1, reportedSensorTemperature: null
});

export function step(state) {
  const next={...state,ticks:state.ticks+1};
  let desired=state.defrost?7.2:state.doorOpen?6.4:state.target;
  let rate=state.defrost?.11:state.doorOpen?.08:.04;

  // Teaching effects are local and schematic. The source describes unstable
  // compressor speed for manipulated sensor feedback, but not a fixed temperature.
  if(state.attackScenario==='sensor'&&state.attackApplied) {
    const sensed=Number(state.reportedSensorTemperature??state.sensorInput??state.temperature);
    // The local controller reacts to the false reading, while temperature remains the physical value.
    desired=sensed<state.temperature-.4?8:sensed>state.temperature+.4?2:state.target;
    rate=.065;
    next.attackTicks=(state.attackTicks||0)+1;
  }
  if(state.attackScenario==='actuator'&&state.attackApplied){desired=state.compressorSpeed<40?8:4;rate=.055;}
  if(state.compressorStopped) {
    desired=8;
    rate=.055;
  }

  const noise=(Math.random()-.5)*.035;
  next.temperature=Math.max(-2,Math.min(9,state.temperature+(desired-state.temperature)*rate+noise));
  next.history=[...state.history.slice(1),next.temperature];
  return next;
}
