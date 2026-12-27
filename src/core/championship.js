import vehicles from '../../data/vehicles/catalog.json';

export const calendar=[
  {track:'clayridge',weather:'dry'},
  {track:'laguna-seca',weather:'dry'},
  {track:'spa',weather:'dynamic'},
  {track:'fuji',weather:'wet'},
  {track:'portimao',weather:'dry'},
  {track:'catalunya',weather:'dynamic'},
  {track:'le-mans',weather:'dynamic'}
];
export const drivers=['player','ai-0','ai-1','ai-2','ai-3','ai-4'];
export const awards=[25,18,15,12,10,8];

export function recordRound(season,track,grid,retired=false){
  const next=calendar[season.rounds.length];
  if(!next || next.track!==track || typeof retired!=='boolean' ||
     !Array.isArray(grid) || grid.length!==drivers.length || !drivers.every(id=>grid.includes(id)))
    throw Error('Invalid championship result');
  const order=retired ? [...grid.filter(id=>id!=='player'),'player'] : [...grid];
  return {...season,rounds:[...season.rounds,{track,order,retired}]};
}

export function restore(raw){
  try{
    const {car,laps,difficulty,rounds}=JSON.parse(raw);
    if(!vehicles.some(v=>v.id===car) || ![1,2,3,5,8,12].includes(laps) ||
       ![.65,.8,.95].includes(difficulty) || !Array.isArray(rounds) || rounds.length>calendar.length)
      return null;
    return rounds.reduce((s,r)=>recordRound(s,r.track,r.order,r.retired),{car,laps,difficulty,rounds:[]});
  }catch{return null}
}

export function standings({rounds}){
  return drivers.map(id=>{
    const scores=rounds.map(r=>r.retired && id==='player'?0:awards[r.order.indexOf(id)]);
    return {id,points:scores.reduce((a,b)=>a+b,0),wins:scores.filter(n=>n===25).length,last:scores.at(-1)??0};
  }).sort((a,b)=>b.points-a.points || b.wins-a.wins || b.last-a.last);
}
