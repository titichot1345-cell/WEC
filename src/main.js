import {createCup} from './ui/championship.js';
import './ui/style.css';
import {createSimulation} from './core/simulation.js';
import {RaceScene} from './rendering/scene.js';
import {Controls} from './input/controls.js';
import {RaceAudio} from './audio/engine.js';
import tracks from '../data/tracks/catalog.json';
import vehicles from '../data/vehicles/catalog.json';

const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const cameraModes=['chase','hood','cockpit','tv'];
const dt=1/120;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const fmtTime=seconds=>{if(!Number.isFinite(seconds)||seconds<0)return '—';const ms=Math.max(0,Math.round(seconds*1000));return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')};
const defaults={camera:'chase',quality:'auto',volume:.65,autoShift:true,touch:false};
let settings={...defaults};
try{const p=JSON.parse(localStorage.getItem('diao-settings-v1')||'{}');settings={camera:cameraModes.includes(p.camera)?p.camera:defaults.camera,quality:['auto','low','high'].includes(p.quality)?p.quality:defaults.quality,volume:Number.isFinite(p.volume)?clamp(p.volume,0,1):defaults.volume,autoShift:typeof p.autoShift==='boolean'?p.autoShift:true,touch:p.touch===true}}catch{}
let selectedCar=0, selectedTrack=0, sim, preview, view='menu', paused=false, scene, last=performance.now(),acc=0,hudElapsed=0,telemetryElapsed=0,telemetry=[],pendingShift=0,settingsWasPaused=false,noticeTimer,pitQueued=false,replayClock=0,replayPose=null;
let frameAvg=16.7,lastImpact=0;
const audio=new RaceAudio();
const attr='Track geometry © OpenTrackData / © OpenStreetMap contributors (ODbL) · Elevation: AWS Terrain Tiles';
function trackCredit(node,t){node.replaceChildren();if(t.country==='Fictional'){node.textContent='Original fictional training circuit';return}const a=el('a',attr);a.href='https://www.openstreetmap.org/copyright';a.target='_blank';a.rel='noopener noreferrer';node.append(a,document.createTextNode(' · '));const b=el('a','Data & license');b.href='https://github.com/titichot1345-cell/WEC/tree/main/data/tracks';b.target='_blank';b.rel='noopener noreferrer';node.append(b)}
function notify(message){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{$('notice').hidden=true},2600)}
function showSettings(){settingsWasPaused=paused;if(view==='race'&&!paused){paused=true;audio.mute();controls.clear()}$('settings-overlay').hidden=false;$('transmission-select').value=settings.autoShift?'auto':'manual';$('quality-select').value=settings.quality;$('camera-select').value=settings.camera;$('volume-slider').value=Math.round(settings.volume*100);$('volume-output').value=Math.round(settings.volume*100)+'%';$('touch-toggle').checked=settings.touch}
function closeSettings(apply=false){if(apply){settings={camera:$('camera-select').value,quality:$('quality-select').value,volume:Number($('volume-slider').value)/100,autoShift:$('transmission-select').value==='auto',touch:$('touch-toggle').checked};try{localStorage.setItem('diao-settings-v1',JSON.stringify(settings))}catch{}applyPrefs()}$('settings-overlay').hidden=true;if(view==='race'&&!settingsWasPaused){paused=false;last=performance.now();acc=0;audio.start()}}
function applyPrefs(){document.body.classList.toggle('touch-visible',settings.touch);audio.setVolume(settings.volume);$('hud-shift-mode').textContent=settings.autoShift?'AUTO':'MANUAL';$('camera-button').textContent=settings.camera.toUpperCase()}
function cycleCamera(){settings.camera=cameraModes[(cameraModes.indexOf(settings.camera)+1)%cameraModes.length];applyPrefs();if(view==='race')notify(settings.camera.toUpperCase()+' CAMERA')}
function togglePause(){if(view!=='race'||!$('settings-overlay').hidden)return;paused=!paused;$('pause-overlay').hidden=!paused;controls.clear();acc=0;last=performance.now();if(paused)audio.mute();else audio.start()}
function resetCar(){if(view!=='race'||paused)return;sim.resetPlayer();notify('Car reset to track');}
function requestPit(){if(view!=='race'||paused||!sim)return;pitQueued=true;sim.requestPit();notify(sim.player.inPit?'Already in the pit lane':'Pit stop requested');}
const controls=new Controls($('touch-controls'),{camera:cycleCamera,pause:togglePause,reset:resetCar,pit:requestPit});
function drawMap(canvas,spec,cars=[]){const ctx=canvas.getContext('2d');const points=spec.points;let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;for(const p of points){const x=Array.isArray(p)?p[0]:p.x,z=Array.isArray(p)?p[1]:p.z;minX=Math.min(minX,x);minZ=Math.min(minZ,z);maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z)}const w=canvas.width,h=canvas.height,k=Math.min((w-30)/Math.max(1,maxX-minX),(h-24)/Math.max(1,maxZ-minZ));const X=x=>w/2+(x-(minX+maxX)/2)*k;const Y=z=>h/2+(z-(minZ+maxZ)/2)*k;ctx.clearRect(0,0,w,h);ctx.beginPath();points.forEach((p,i)=>{const x=X(Array.isArray(p)?p[0]:p.x),y=Y(Array.isArray(p)?p[1]:p.z);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.closePath();ctx.strokeStyle='#547570';ctx.lineWidth=7;ctx.lineJoin='round';ctx.stroke();ctx.strokeStyle='#d2dec9';ctx.lineWidth=3;ctx.stroke();const a=points[0];ctx.fillStyle='#f3f4e5';ctx.fillRect(X(Array.isArray(a)?a[0]:a.x)-3,Y(Array.isArray(a)?a[1]:a.z)-3,6,6);for(let i=cars.length-1;i>=0;i--){const c=cars[i];ctx.beginPath();ctx.arc(X(c.x),Y(c.z),i===0?5:3,0,Math.PI*2);ctx.fillStyle=i===0?'#e0ef5d':'#fc856e';ctx.fill();if(i===0){ctx.strokeStyle='#102a24';ctx.lineWidth=1.5;ctx.stroke()}}}
function makeOptions(){vehicles.forEach((v,i)=>{const b=el('button',undefined,'car-option');b.type='button';b.style.setProperty('--swatch',typeof v.color==='number'?'#'+v.color.toString(16).padStart(6,'0'):v.color||'#d3ec5c');b.append(el('span',v.class,'class'),el('span',v.name,'car-name'));b.addEventListener('click',()=>{selectedCar=i;updateMenu(true)});$('car-options').append(b)});tracks.forEach((t,i)=>{const o=el('option',t.name);o.value=String(i);$('track-select').append(o)});$('track-select').addEventListener('change',()=>{selectedTrack=Number($('track-select').value);updateMenu(true)});}
function updateMenu(reload){const v=vehicles[selectedCar],t=tracks[selectedTrack];[...$('car-options').children].forEach((b,i)=>{b.classList.toggle('selected',i===selectedCar);b.setAttribute('aria-pressed',String(i===selectedCar))});$('car-specs').replaceChildren(...[[Math.round(v.power)+' kW','POWER'],[v.mass+' kg','MASS'],[v.wheelbase+' m','WB']].map(([val,label])=>{const s=el('span');s.append(el('b',val),document.createTextNode(' '+label));return s}));$('track-info').textContent=(t.generatedLength/1000).toFixed(2)+' km · '+t.width+' m width · '+(t.country==='Fictional'?'Original course':'OSM / DEM estimate');$('preview-class').textContent=v.class;$('preview-name').textContent=v.name;$('preview-track').textContent=t.name;drawMap($('menu-map'),t);trackCredit($('menu-attribution'),t);if(reload&&scene){preview=createSimulation(t,v,{mode:'practice',opponents:0,laps:1,weather:$('weather-select').value});scene.load(preview)}}
function soloMode(mode){return mode==='practice'||mode==='time-trial'||mode==='qualifying'}
function raceOptions(){const mode=$('mode-select').value;return{laps:Number($('lap-select').value),opponents:soloMode(mode)?0:5,weather:$('weather-select').value,difficulty:Number($('difficulty-select').value),mode,autoShift:settings.autoShift,vehicles}}
let cupEntry=null;
const cup=createCup(()=>({
  car:vehicles[selectedCar].id,laps:Number($('lap-select').value),
  difficulty:Number($('difficulty-select').value),rounds:[]
}),entry=>{
  cupEntry={...entry,garageTrack:selectedTrack,garageCar:selectedCar};
  selectedTrack=tracks.findIndex(t=>t.id===entry.track);
  selectedCar=vehicles.findIndex(v=>v.id===entry.car);
  startRace();
});
function startRace(){
  if(!scene)return;
  controls.clear();
  const options=raceOptions();
  if(cupEntry){
    const {laps,weather,difficulty}=cupEntry;
    Object.assign(options,{mode:'race',opponents:5,laps,weather,difficulty});
  }
  $('retire').hidden=!cupEntry;
  sim=createSimulation(tracks[selectedTrack],vehicles[selectedCar],options);scene.load(sim);view='race';paused=false;pendingShift=0;pitQueued=false;replayPose=null;acc=0;document.activeElement?.blur();last=performance.now();telemetry=[];telemetryElapsed=0;hudElapsed=0;lastImpact=0;$('menu').hidden=true;$('menu-header').hidden=true;$('pause-overlay').hidden=true;$('results-overlay').hidden=true;$('replay-overlay').hidden=true;$('hud').hidden=false;trackCredit($('race-attribution'),tracks[selectedTrack]);$('hud-track').textContent=(cupEntry?'R'+(cupEntry.rounds.length+1)+' · ':'')+tracks[selectedTrack].name.toUpperCase();$('race-message').textContent='';audio.start();applyPrefs();updateHud()}
function backToGarage(){
  if(cupEntry){
    selectedTrack=cupEntry.garageTrack;
    selectedCar=cupEntry.garageCar;
    cupEntry=null;
  }
  view='menu';paused=false;replayPose=null;audio.mute();controls.clear();$('hud').hidden=true;$('results-overlay').hidden=true;$('replay-overlay').hidden=true;$('pause-overlay').hidden=true;$('settings-overlay').hidden=true;$('menu').hidden=false;$('menu-header').hidden=false;updateMenu(true)}
function updateLeaderboard(rows){const list=$('leaderboard-rows');list.replaceChildren();for(const r of rows.slice(0,6)){const row=el('div',undefined,'leader-row'+(r.player||r.id===sim.player.id?' player':''));row.append(el('span',String(r.position)),el('span',r.name),el('span',r.class||r.vehicle?.class||''));list.append(row)}}
function updateHud(){if(!sim)return;const p=sim.player;const standing=sim.standings();const pos=standing.find(r=>r.id===p.id)?.position||1;$('hud-position').textContent=pos+'/'+sim.cars.length;$('hud-lap').textContent=p.lap+'/'+(sim.mode==='practice'?'∞':sim.lapTarget);$('hud-time').textContent=fmtTime(sim.time);$('hud-speed').textContent=Math.round(Math.abs(p.speed)*3.6);$('hud-gear').textContent=p.gear===0?'N':String(p.gear);$('hud-rpm').textContent=Math.round(p.rpm);$('hud-fuel').textContent=Number.isFinite(p.fuel)?p.fuel.toFixed(1)+'L':'—';$('hud-tire').textContent=Number.isFinite(p.tireTemp)?Math.round(p.tireTemp)+'°C':'—';$('rpm-fill').style.width=clamp(p.rpm/(p.vehicle.redlineRPM||8500)*100,0,100)+'%';$('throttle-fill').style.width=clamp((p.controls?.throttle||0)*100,0,100)+'%';$('brake-fill').style.width=clamp((p.controls?.brake||0)*100,0,100)+'%';$('hud-best').textContent='BEST '+fmtTime(p.bestLap);$('hud-weather').textContent=(sim.weather?.type||'dry').toUpperCase()+' · '+Math.round((sim.weather?.wetness||0)*100)+'% WET';$('hud-fps').textContent=Math.round(1000/Math.max(1,frameAvg))+' FPS';$('hud-pit').textContent=p.inPit?(p.pitServiced?'PIT EXIT':'IN PIT'):p.pitRequested?'PIT REQUESTED':'PIT READY';updateLeaderboard(standing);drawMap($('race-map'),tracks[selectedTrack],sim.cars);if((p.damage||0)>lastImpact+.02){$('race-message').textContent='CONTACT';lastImpact=p.damage;setTimeout(()=>{$('race-message').textContent=''},1500)}}
function finish(retired=false){
  if(view!=='race')return;
  $('pause-overlay').hidden=true;
  $('hud').hidden=true;
  $('cup-result').hidden=!cupEntry;
  $('results-restart').textContent=cupEntry?'CUP STANDINGS  ↗':'RACE AGAIN  ↗';
  view='results';paused=true;audio.mute();controls.clear();const rows=sim.results();
  if(cupEntry)$('cup-result').textContent=cup.finish(cupEntry.track,rows,retired);
  if(retired){
    rows.push(rows.splice(rows.findIndex(r=>r.player),1)[0]);
    rows.forEach((r,i)=>r.position=i+1);
  }
  const p=rows.find(r=>r.id===sim.player.id);const quali=sim.mode==='qualifying';$('results-summary').textContent=retired?'RETIRED':quali?('BEST '+fmtTime(sim.player.bestLap)+'  ·  P'+(p?.position||1)):('P'+(p?.position||1)+'  /  '+rows.length+'  ·  '+fmtTime(p?.time??sim.time));$('results-rows').replaceChildren();for(const r of rows){const row=el('div',undefined,'result-row'+(r.id===sim.player.id?' player':''));row.append(el('span',String(r.position)),el('span',r.name),el('span',r.class||''),el('span',retired&&r.player?'DNF':quali?fmtTime(r.bestLap):(r.finished?fmtTime(r.time):'L'+r.lap+' · running')));$('results-rows').append(row)}$('results-overlay').hidden=false}
function sampleReplay(time){const frames=sim?.replay?.frames;if(!frames?.length)return null;let i=0;while(i<frames.length-1&&frames[i+1].t<time)i++;const a=frames[i],b=frames[Math.min(frames.length-1,i+1)],span=Math.max(1e-4,b.t-a.t),u=clamp((time-a.t)/span,0,1);const cars=a.cars.map((row,index)=>{const other=b.cars[index]||row;const heading=row[4]+Math.atan2(Math.sin(other[4]-row[4]),Math.cos(other[4]-row[4]))*u;return{id:row[0],x:row[1]+(other[1]-row[1])*u,z:row[2]+(other[2]-row[2])*u,y:row[3]+(other[3]-row[3])*u,heading,speed:row[5]+(other[5]-row[5])*u,gear:other[6],rpm:row[7]+(other[7]-row[7])*u,steerAngle:0,controls:{steer:0,brake:0,throttle:0},vehicle:sim.cars[index]?.vehicle||sim.player.vehicle}});return{track:sim.track,weather:sim.weather,cars,player:cars[0]}}
function startReplay(){if(!sim?.replay?.frames?.length){notify('No replay recorded');return}view='replay';replayClock=sim.replay.frames[0].t;replayPose=sampleReplay(replayClock);$('results-overlay').hidden=true;$('replay-overlay').hidden=false;$('hud').hidden=false}
function closeReplay(){view='results';replayPose=null;$('replay-overlay').hidden=true;$('results-overlay').hidden=false;$('hud').hidden=true}
function record(){const p=sim.player;if(telemetry.length>=72000)return;telemetry.push([sim.time.toFixed(3),p.lap,p.speed.toFixed(3),Math.round(p.rpm),p.gear,p.x.toFixed(2),p.z.toFixed(2),Number(p.controls?.throttle||0).toFixed(2),Number(p.controls?.brake||0).toFixed(2),Number(sim.weather?.wetness||0).toFixed(2)])}
function exportTelemetry(){const header='time_s,lap,speed_mps,rpm,gear,x_m,z_m,throttle,brake,wetness';const csv=[header,...telemetry.map(r=>r.join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=el('a');a.href=url;a.download='diao-telemetry.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function tick(now){const real=Math.min((now-last)/1000,.25);last=now;frameAvg=frameAvg*.96+Math.max(1,real*1000)*.04;if(view==='menu'&&preview){if(!$('cup').open)scene.render(preview,real,'showcase',settings.quality)}else if(view==='replay'&&sim){replayClock+=real;const frames=sim.replay.frames;replayPose=sampleReplay(replayClock)||replayPose;if(replayPose)scene.render(replayPose,real,settings.camera,settings.quality);$('replay-status').textContent='Replay '+fmtTime(replayClock)+' / '+fmtTime(frames.at(-1)?.t||0);if(frames.length&&replayClock>=frames.at(-1).t)replayClock=frames[0].t}else if(sim){if(view==='race'&&!paused){const input=controls.read(settings.autoShift);if(pitQueued){input.pit=true;pitQueued=false}acc+=real;if(input.shift)pendingShift=input.shift;while(acc>=dt){sim.step(dt,{...input,shift:pendingShift,pit:input.pit});pendingShift=0;input.pit=false;acc-=dt}hudElapsed+=real;telemetryElapsed+=real;if(telemetryElapsed>=.1){record();telemetryElapsed=0}if(hudElapsed>=.11){updateHud();hudElapsed=0}audio.update(sim.player,sim.weather,settings.camera);if(sim.phase==='finished'||sim.player.finished){updateHud();finish()}}scene.render(sim,real,settings.camera,settings.quality)}requestAnimationFrame(tick)}
function listen(id,fn){$(id).addEventListener('click',fn)}
listen('start-race',startRace);listen('open-settings',showSettings);listen('pause-settings',showSettings);listen('close-settings',()=>closeSettings(false));listen('save-settings',()=>closeSettings(true));listen('camera-button',cycleCamera);listen('pause-button',togglePause);listen('resume-button',togglePause);listen('restart-button',startRace);listen('quit-button',backToGarage);listen('reset-button',resetCar);listen('pit-button',requestPit);listen('touch-pit',requestPit);listen('retire',()=>{
  if(cupEntry && paused && confirm('Retire with zero points and advance to the next round?'))finish(true);
});
listen('results-restart',()=>{
  if(!cupEntry)return startRace();
  backToGarage();
  cup.show();
});listen('results-replay',startReplay);listen('replay-close',closeReplay);listen('results-quit',backToGarage);listen('export-telemetry',exportTelemetry);
$('volume-slider').addEventListener('input',e=>{$('volume-output').value=e.target.value+'%'});
$('weather-select').addEventListener('change',()=>{if(view==='menu')updateMenu(true)});
$('mode-select').addEventListener('change',()=>{const mode=$('mode-select').value;$('difficulty-select').disabled=soloMode(mode);$('lap-select').disabled=mode==='practice'});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&view==='race'&&!paused)togglePause()});
makeOptions();applyPrefs();
try{scene=new RaceScene($('scene'));updateMenu(true);window.addEventListener('resize',()=>scene.resize());requestAnimationFrame(tick)}catch(err){console.error(err);$('scene-error').hidden=false;$('scene-error').textContent='WebGL 2 initialization failed. Use a browser with hardware acceleration or enable WebGL 2.';$('start-race').disabled=true}
