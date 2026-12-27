import {awards,calendar,recordRound,restore,standings} from '../core/championship.js';
import tracks from '../../data/tracks/catalog.json';
import vehicles from '../../data/vehicles/catalog.json';

const $=id=>document.getElementById(id);
const key='diao-cup-v1';
const name=id=>id==='player'?'YOU':'DRIVER 0'+(Number(id.slice(3))+1);

function row(label,value,current){
  const li=document.createElement('li');
  const score=document.createElement('b');
  score.textContent=value;
  li.append(label,score);
  if(current)li.className='current';
  return li;
}

export function createCup(garage,launch){
  let season=null;
  const warning=$('cup-storage');
  try{
    const raw=localStorage.getItem(key);
    season=restore(raw);
    if(raw && !season)warning.textContent='Invalid save. Starting a round will replace it.';
  }catch{warning.textContent='Storage unavailable. Progress lasts only in this tab.'}

  function save(){
    try{
      if(season)localStorage.setItem(key,JSON.stringify(season));
      else localStorage.removeItem(key);
      warning.textContent='';
    }catch{warning.textContent='Could not save. Progress lasts only in this tab.'}
  }

  function show(){
    const entry=season??garage();
    const next=entry.rounds.length;
    const board=standings(entry);
    const car=vehicles.find(v=>v.id===entry.car);
    const level={0.65:'Rookie',0.8:'Sport',0.95:'Pro'}[entry.difficulty];
    $('cup-info').textContent=car.name+' · '+entry.laps+' LAP'+(entry.laps===1?'':'S')+' · '+level+
      (next===calendar.length?' · CHAMPION — '+name(board[0].id):'');
    $('cup-events').replaceChildren(...calendar.map(({track,weather},i)=>{
      const result=entry.rounds[i];
      const mark=result ? (result.retired?'DNF':'P'+(result.order.indexOf('player')+1)) : weather.toUpperCase();
      return row('0'+(i+1)+'  '+tracks.find(t=>t.id===track).name,mark,i===next);
    }));
    $('cup-board').replaceChildren(...board.map(({id,wins,points},i)=>
      row((i+1)+'  '+name(id),wins+' / '+points,id==='player')));
    $('cup-rules').textContent=(season?'Settings locked for this season. ':'Choose car, laps and AI in the garage before entering. ')+
      'Points at player finish: '+awards.join(' / ')+'. Ties use wins, then latest score. Retiring earns zero. Saved locally after each round.';
    $('cup-start').hidden=next===calendar.length;
    $('cup-start').textContent='START ROUND '+(next+1)+' / '+calendar.length+'  ↗';
    $('cup-start').disabled=$('start-race').disabled;
    $('cup-reset').hidden=!season;
    if(!$('cup').open)$('cup').showModal();
    $('cup').scrollTop=0;
  }

  $('open-cup').onclick=show;
  $('close-cup').onclick=()=>$('cup').close();
  $('cup-reset').onclick=()=>{
    if(!confirm('Erase this season and its results?'))return;
    season=null;
    save();
    show();
  };
  $('cup-start').onclick=()=>{
    season??=garage();
    save();
    $('cup').close();
    const event=calendar[season.rounds.length];
    launch({...season,...event});
  };

  function finish(track,rows,retired){
    season=recordRound(season,track,rows.map(r=>r.id),retired);
    save();
    const board=standings(season);
    const rank=board.findIndex(r=>r.id==='player');
    const player=board[rank];
    const title=season.rounds.length===calendar.length?'FINAL':'DIAO CUP';
    return title+' · P'+(rank+1)+' · +'+player.last+' PTS · '+player.points+' TOTAL '+warning.textContent;
  }
  return {show,finish};
}
