import {test,expect} from 'vitest';
import {calendar,drivers,recordRound,standings,restore} from '../src/core/championship.js';
import tracks from '../data/tracks/catalog.json';
import vehicles from '../data/vehicles/catalog.json';
import {createSimulation} from '../src/core/simulation.js';

const season={car:'hx01',laps:2,difficulty:.8,rounds:[]};
const grid=createSimulation(tracks[0],vehicles[0],{vehicles}).results().map(r=>r.id);

test('all seven rounds use real catalog entries and the simulation grid',()=>{
  expect(new Set(grid)).toEqual(new Set(drivers));
  expect(new Set(calendar.map(r=>r.track))).toEqual(new Set(tracks.map(t=>t.id)));
  let s=season;
  for(const event of calendar){
    s=recordRound(s,event.track,drivers);
    expect(restore(JSON.stringify(s))).toEqual(s);
    expect(()=>recordRound(s,event.track,grid)).toThrow();
  }
  expect(standings(s)[0]).toMatchObject({id:'player',points:175,wins:7});
});
test('retirement earns zero and preserves the other positions',()=>{
  const s=recordRound(season,calendar[0].track,grid,true);
  expect(standings(s).at(-1)).toMatchObject({id:'player',points:0});
  expect(standings(s)[0].points).toBe(25);
  expect(season.rounds).toHaveLength(0);
});
test('ties favor the better latest result and invalid saves are rejected',()=>{
  const a=recordRound(season,calendar[0].track,drivers);
  const b=recordRound(a,calendar[1].track,[drivers[1],drivers[0],...drivers.slice(2)]);
  expect(standings(b)[0].id).toBe(drivers[1]);
  for(const raw of ['{',JSON.stringify({...a,car:'unknown'}),JSON.stringify({...a,rounds:[{...a.rounds[0],order:Array(6).fill('player')}]})])
    expect(restore(raw)).toBeNull();
});

test('classification from a simulation crossing the finish line awards the winner',()=>{
  const sim=createSimulation(tracks[0],vehicles[0],{vehicles,laps:1});
  sim.player.progress=sim.track.length;
  sim.step(1/120,{});
  expect(sim.phase).toBe('finished');
  const s=recordRound(season,tracks[0].id,sim.results().map(r=>r.id));
  expect(standings(s)[0]).toMatchObject({id:'player',points:25});
});
