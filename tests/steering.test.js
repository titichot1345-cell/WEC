import { test } from 'vitest';
import assert from 'node:assert/strict';
import { Controls } from '../src/input/controls.js';
import { createSimulation, FIXED_DT } from '../src/core/simulation.js';
import { readFileSync } from 'node:fs';
const vehicle = JSON.parse(readFileSync(new URL('../data/vehicles/catalog.json', import.meta.url), 'utf8'))[0];
const track = {id:'steering-fixture',name:'Steering fixture',width:16,points:[[0,0,0],[0,500,0],[500,500,0],[500,0,0]]};
function readControls(keys=[], held=[], axis=null){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const pad={connected:true,axes:[axis],buttons:Array.from({length:10},()=>({pressed:false,value:0}))};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>axis===null?[]:[pad]}});
  try{
    const c=Object.assign(Object.create(Controls.prototype),{keys:new Set(keys),held:new Map(held.map((value,i)=>[i,value])),shift:0,lastButtons:[],actions:{}});
    return c.read(true);
  }finally{if(previous)Object.defineProperty(globalThis,'navigator',previous);else delete globalThis.navigator;}
}
function assertDirection(input, expected){
  const sim=createSimulation(track,vehicle,{opponents:0,mode:'practice'});
  const p=sim.player;
  const heading=p.heading,x=p.x,z=p.z;
  // Three.js camera looks along +forward. Its screen-right is forward cross world-up.
  const rightX=-Math.cos(heading),rightZ=Math.sin(heading);
  for(let i=0;i<120;i++)sim.step(FIXED_DT,{...input,throttle:1});
  const side=(p.x-x)*rightX+(p.z-z)*rightZ;
  assert.ok(side*expected>0.05,'incorrect driver-view lateral displacement: '+side);
  const turn=Math.atan2(Math.sin(p.heading-heading),Math.cos(p.heading-heading));
  assert.ok(-turn*expected>0.02,'wrong yaw direction: '+turn);
}
test('keyboard WASD and arrows steer in the actual driver-view direction',()=>{
  for(const [key,side] of [['KeyA',-1],['ArrowLeft',-1],['KeyD',1],['ArrowRight',1]])assertDirection(readControls([key]),side);
});
test('touch steering uses the same actual driver-view direction',()=>{
  assertDirection(readControls([],['left']),-1);assertDirection(readControls([],['right']),1);
});
test('standard gamepad steering uses the actual driver-view direction',()=>{
  assertDirection(readControls([],[],-.8),-1);assertDirection(readControls([],[],.8),1);
});
test('opposite held inputs cancel and gamepad dead zone is neutral',()=>{
  assert.equal(readControls(['KeyA','KeyD']).steer,0);assert.equal(readControls([],['left','right']).steer,0);assert.equal(readControls([],[],.1).steer,0);
});
