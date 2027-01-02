import { describe, it, expect } from 'vitest';
import { createTrack } from '../src/tracks/track.js';
import { createSimulation, FIXED_DT } from '../src/core/simulation.js';
import { readFileSync } from 'node:fs';

const vehicles = JSON.parse(readFileSync(new URL('../data/vehicles/catalog.json', import.meta.url), 'utf8'));
const radius = 72;
const fixture = { id:'test-loop', name:'Test Loop', width:16,
  points: Array.from({length:90}, (_,i) => {
    const a = i * 2 * Math.PI / 90;
    return [Math.cos(a)*radius, Math.sin(a)*radius, Math.sin(a)*2];
  })
};
const held = (sim, seconds, input={}) => {
  for(let i=0;i<Math.round(seconds/FIXED_DT);i++) sim.step(FIXED_DT,input);
};
describe('track interface',()=>{
  it('preserves meter scale, closure and signed offset',()=>{
    const track=createTrack(fixture);
    expect(track.length).toBeCloseTo(452.3,0);
    const p=track.sample(30);
    const q=track.project(p.x+Math.cos(p.heading)*2,p.z-Math.sin(p.heading)*2);
    expect(q.distance).toBeCloseTo(30,0);
    expect(q.offset).toBeCloseTo(2,1);
    expect(track.sample(track.length+30).x).toBeCloseTo(p.x,5);
    expect(Number.isFinite(q.y)).toBe(true);
  });
  it('rejects invalid geometry',()=>{
    expect(()=>createTrack({width:10,points:[[0,0,0],[1,0,0]]})).toThrow();
  });
});
describe('fixed-step drivetrain and handling',()=>{
  it('accelerates, upshifts and brakes without non-finite state',()=>{
    const sim=createSimulation(fixture,vehicles[0],{opponents:0});
    // Drive on centerline with pure pursuit; braking is held later.
    for(let i=0;i<120*3;i++) {
      const p=sim.track.sample(sim.player.trackDistance+20);
      const bearing=Math.atan2(p.x-sim.player.x,p.z-sim.player.z);
      const e=Math.atan2(Math.sin(bearing-sim.player.heading),Math.cos(bearing-sim.player.heading));
      sim.step(FIXED_DT,{throttle:1,steer:Math.max(-1,Math.min(1,e*2.2))});
    }
    expect(sim.player.speed).toBeGreaterThan(12);
    expect(sim.player.rpm).toBeGreaterThan(900);
    expect(sim.player.gear).toBeGreaterThan(1);
    const speed=sim.player.speed;
    held(sim,1.5,{brake:1});
    expect(sim.player.speed).toBeLessThan(speed-4);
    expect(Number.isFinite(sim.player.x+sim.player.z+sim.player.y)).toBe(true);
  });
  it('allows manual gear selection with a bounded gearbox',()=>{
    const sim=createSimulation(fixture,vehicles[0],{opponents:0,autoShift:false});
    sim.step(FIXED_DT,{shift:1,autoShift:false});
    expect(sim.player.gear).toBe(2);
    held(sim,0.5,{});
    sim.step(FIXED_DT,{shift:-1,autoShift:false});
    expect(sim.player.gear).toBe(1);
    held(sim,0.5,{});
    sim.step(FIXED_DT,{shift:-1,autoShift:false});
    expect(sim.player.gear).toBe(1);
  });
  it('wet surface reduces available grip and malformed controls are finite',()=>{
    const dry=createSimulation(fixture,vehicles[0],{opponents:0,weather:'dry'});
    const wet=createSimulation(fixture,vehicles[0],{opponents:0,weather:'rain'});
    expect(wet.weather.grip).toBeLessThan(dry.weather.grip);
    held(dry,1,{throttle:Infinity,steer:NaN,brake:-1});
    expect(Number.isFinite(dry.player.speed)).toBe(true);
    expect(dry.player.speed).toBeGreaterThanOrEqual(0);
  });
  it('contains outward motion at a barrier, then reset returns to the track',()=>{
    const sim=createSimulation(fixture,vehicles[0],{opponents:0});
    held(sim,5,{throttle:1,steer:1});
    const p=sim.track.project(sim.player.x,sim.player.z);
    expect(Math.abs(p.offset)).toBeLessThanOrEqual(sim.track.width/2+4.1);
    sim.resetPlayer();
    expect(Math.abs(sim.track.project(sim.player.x,sim.player.z).offset)).toBeLessThan(0.2);
    expect(sim.player.speed).toBe(0);
  });
  it('same input and elapsed time are deterministic',()=>{
    const a=createSimulation(fixture,vehicles[0],{opponents:2,weather:'dynamic'});
    const b=createSimulation(fixture,vehicles[0],{opponents:2,weather:'dynamic'});
    held(a,4,{throttle:.5,steer:.3});
    held(b,4,{throttle:.5,steer:.3});
    expect(a.snapshot()).toEqual(b.snapshot());
  });
});
describe('race and AI',()=>{
  it('AI competes using physics and completes a lap with timing',()=>{
    const sim=createSimulation(fixture,vehicles[0],{opponents:2,laps:1});
    held(sim,90,{});
    const ai=sim.cars.slice(1);
    expect(ai.some(car=>car.finished && car.bestLap>0)).toBe(true);
    expect(ai.every(car=>Number.isFinite(car.speed+car.progress))).toBe(true);
    const ranking=sim.standings();
    expect(ranking[0].position).toBe(1);
    expect(ranking.every(r=>r.class)).toBe(true);
  });
});

describe('confidence on sourced circuits',()=>{
  const tracks=JSON.parse(readFileSync(new URL('../data/tracks/catalog.json', import.meta.url),'utf8'));
  it('AI can complete training circuit without repeated recovery or excessive track-limit penalties',()=>{
    const sim=createSimulation(tracks.find(t=>t.id==='clayridge'),vehicles[0],{opponents:1,laps:1});
    held(sim,110,{});
    const ai=sim.cars[1];
    expect(ai.finished).toBe(true);
    expect(ai.penalty).toBeLessThan(8);
  });
});

describe('pit lane, modes and replay',()=>{
  it('builds a pit corridor and services a stopped car',()=>{
    const sim=createSimulation(fixture,vehicles[0],{opponents:0,laps:1});
    expect(sim.track.pit.length).toBeGreaterThan(200);
    const pit=sim.track.pit;
    const box=pit.sample((pit.boxStart+pit.boxEnd)/2);
    sim.player.inPit=true;
    sim.player.x=box.x;sim.player.z=box.z;sim.player.y=box.y;sim.player.heading=box.heading;
    sim.player.speed=0;sim.player.pitDistance=box.distance;sim.player.fuel=4;sim.player.tireWear=.4;sim.player.damage=.5;
    held(sim,3.4,{brake:1});
    expect(sim.player.pitServiced).toBe(true);
    expect(sim.player.fuel).toBeGreaterThan(vehicles[0].fuelCapacity-0.05);
    expect(sim.player.tireWear).toBeLessThan(.01);
    expect(sim.player.damage).toBeLessThan(.5);
  });
  it('enters the pit lane when a stop is requested near the start line',()=>{
    const sim=createSimulation(fixture,vehicles[0],{opponents:0,laps:1});
    const d=sim.track.length-10;
    const p=sim.track.sample(d);
    sim.player.x=p.x;sim.player.z=p.z;sim.player.y=p.y;sim.player.heading=p.heading;
    sim.player.trackDistance=d;sim.player.progress=d;sim.player.projection=p.index;
    sim.requestPit();
    sim.step(FIXED_DT,{brake:1});
    expect(sim.player.inPit).toBe(true);
    expect(sim.player.pitDistance).toBeGreaterThanOrEqual(0);
  });
  it('records replay frames and classifies qualifying by best lap',()=>{
    const sim=createSimulation(fixture,vehicles[1],{mode:'qualifying',laps:1,opponents:0});
    expect(sim.cars).toHaveLength(1);
    held(sim,2,{throttle:.4});
    expect(sim.replay.frames.length).toBeGreaterThan(5);
    expect(sim.replay.frames[0].cars[0][0]).toBe('player');
    sim.player.bestLap=41.2;
    expect(sim.standings()[0].bestLap).toBe(41.2);
  });
  it('uses faster wear in endurance than in a dry race',()=>{
    const race=createSimulation(fixture,vehicles[0],{mode:'race',opponents:0});
    const enduro=createSimulation(fixture,vehicles[0],{mode:'endurance',opponents:0});
    held(race,2,{throttle:1});
    held(enduro,2,{throttle:1});
    expect(enduro.player.tireWear).toBeGreaterThan(race.player.tireWear);
    expect(enduro.player.fuel).toBeLessThan(race.player.fuel);
  });
});

describe('real-source multi-class regression',()=>{
  const tracks=JSON.parse(readFileSync(new URL('../data/tracks/catalog.json', import.meta.url),'utf8'));
  for (const id of ['laguna-seca','spa','fuji','portimao','catalunya','le-mans']) {
    it(id+' supports complete multi-class laps in rain',()=>{
      const track=tracks.find(t=>t.id===id);
      const sim=createSimulation(track,vehicles[0],{opponents:3,laps:1,weather:'rain'});
      const budget=Math.max(350, track.generatedLength/12);
      for(let i=0;i<budget/FIXED_DT;i++){
        sim.step(FIXED_DT,{});
        if(sim.cars.slice(1).every(c=>c.finished))break;
      }
      expect(sim.cars.slice(1).every(car=>car.finished&&car.bestLap>0)).toBe(true);
      expect(new Set(sim.cars.map(c=>c.vehicle.class)).size).toBe(3);
      expect(sim.cars.slice(1).every(car=>car.penalty<10)).toBe(true);
      expect(sim.weather.wetness).toBeGreaterThan(.8);
    });
  }
});

describe('pit exit race distance', () => {
  const catalog = JSON.parse(readFileSync(new URL('../data/tracks/catalog.json', import.meta.url),'utf8'));
  for (const spec of catalog) it(spec.id + ' counts the next lap at the line', () => {
    const sim = createSimulation(spec,vehicles[0],{opponents:0,laps:3});
    const {player:c,track:t} = sim;
    const move = p => Object.assign(c,{x:p.x,y:p.y,z:p.z,heading:p.heading,speed:0});
    const d = t.length-10;
    move(t.sample(d));
    Object.assign(c,{trackDistance:d,progress:d,projection:t.sample(d).index});
    sim.requestPit();
    sim.step(FIXED_DT,{brake:1});
    expect(c.inPit).toBe(true);
    move(t.pit.sample(t.pit.length-.1));
    sim.step(FIXED_DT,{brake:1});
    expect(c.inPit).toBe(false);
    expect(c.lapCrossings).toBe(1);
    expect(c.progress).toBeCloseTo(t.length+c.trackDistance,3);
    // Advance to just before the next line without running a whole race.
    const before=t.sample(t.length-1);
    move(before);
    Object.assign(c,{trackDistance:before.distance,projection:before.index,progress:c.progress+t.length-1-c.trackDistance});
    move(t.sample(1));
    sim.step(FIXED_DT,{brake:1});
    expect(c.lapCrossings).toBe(2);
  });
});
