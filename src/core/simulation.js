import { createTrack } from '../tracks/track.js';
import vehicleCatalog from '../../data/vehicles/catalog.json' with { type: 'json' };

export const FIXED_DT = 1 / 120;
const GRAVITY = 9.80665;
const AIR_DENSITY = 1.225;
const TAU=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const wrap=(v,n)=>((v%n)+n)%n;
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,dt,rate)=>lerp(a,b,1-Math.exp(-dt*rate));
const neutral=()=>({throttle:0,brake:0,steer:0,shift:0});
const worldVelocity=car=>({x:Math.sin(car.heading)*car.speed+Math.cos(car.heading)*car.lateralSpeed,
  z:Math.cos(car.heading)*car.speed-Math.sin(car.heading)*car.lateralSpeed});
function setWorldVelocity(car,x,z){
  car.speed=clamp(x*Math.sin(car.heading)+z*Math.cos(car.heading),0,130);
  car.lateralSpeed=clamp(x*Math.cos(car.heading)-z*Math.sin(car.heading),-30,30);
}
function validateVehicle(spec){
  if (!spec || typeof spec.name!=='string'|| !Array.isArray(spec.gears)||spec.gears.length<2 ||
      spec.gears.some(g=>!Number.isFinite(g)||g<=0)) throw new TypeError('Invalid vehicle');
  for(const key of ['mass','power','torque','length','width','height','wheelbase','cgHeight','yawInertia','finalDrive','wheelRadius','idleRPM','redlineRPM','shiftRPM','dragArea','liftArea','grip','cornerStiffness','brakeForce','fuelCapacity']){
    if(!Number.isFinite(spec[key])||spec[key]<=0)throw new TypeError('Invalid vehicle parameter '+key);
  }
  for(const key of ['frontWeight','aeroBalance','brakeBias','driveLoss'])if(!Number.isFinite(spec[key])||spec[key]<=0||spec[key]>=1)throw new TypeError('Invalid vehicle fraction '+key);
  if(spec.redlineRPM<=spec.idleRPM||spec.shiftRPM>spec.redlineRPM)throw new TypeError('Invalid RPM range');
  return spec;
}
function normalized(input){
  return {
    throttle:clamp(finite(input?.throttle),0,1),brake:clamp(finite(input?.brake),0,1),
    steer:clamp(finite(input?.steer),-1,1),shift:Math.sign(clamp(finite(input?.shift),-1,1)),
    autoShift:typeof input?.autoShift==='boolean'?input.autoShift:undefined,
    pit:input?.pit===true
  };
}
function createWeather(type){
  const kind=type==='wet'?'rain':(['dry','rain','dynamic'].includes(type)?type:'dry');
  return{type:kind,wetness:kind==='rain'?.85:0,rain:kind==='rain'?.75:0,grip:kind==='rain'?.68:1,
    trackTemperature:kind==='rain'?21:34,airTemperature:kind==='rain'?18:24,timeOfDay:14,rubber:0};
}
function weatherTick(w,t,dt){
  const wave=(Math.sin(t/40-1.3)+1)/2;
  w.rain=w.type==='rain'?.75:w.type==='dynamic'?Math.max(0,(wave-.42)*1.5):0;
  w.wetness=clamp(w.wetness+(w.rain*.018-(1-w.rain)*.007)*dt,0,1);
  w.rubber=clamp(w.rubber+(.0003*(1-w.wetness)-.001*w.rain)*dt,0,1);
  w.grip=clamp(1+w.rubber*.04-w.wetness*.37,.57,1.05);
  w.trackTemperature=smooth(w.trackTemperature,34-15*w.wetness,dt,.025);
  w.airTemperature=24-6*w.wetness;
  w.timeOfDay=(14+t/3600)%24;
}
function steeringLimit(speed){return .55/(1+Math.max(0,speed)*.046);}
function mkCar(track,vehicle,id,name,distance,lane,skill,player=false){
  const p=track.sample(distance);
  return{id,name,vehicle,player,skill,x:p.x+Math.cos(p.heading)*lane,z:p.z-Math.sin(p.heading)*lane,y:p.y,
    heading:p.heading,speed:0,lateralSpeed:0,yawRate:0,steerAngle:0,rpm:vehicle.idleRPM,gear:1,
    lap:1,progress:distance,trackDistance:wrap(distance,track.length),bestLap:null,lastLap:null,lapTime:0,
    sector:1,sectorTime:0,sectorTimes:[null,null,null],fuel:vehicle.fuelCapacity,tireTemp:75,tireWear:0,slip:0,
    slipAngle:0,damage:0,brakeTemp:100,finished:false,finishTime:null,penalty:0,trackLimits:0,
    controls:neutral(),acceleration:0,frontLoad:vehicle.mass*GRAVITY*vehicle.frontWeight,
    rearLoad:vehicle.mass*GRAVITY*(1-vehicle.frontWeight),shiftCooldown:0,projection:p.index,lapCrossings:0,
    lapStart:0,sectorStart:0,stuck:0,aiClock:0,offTrackTimer:0,collisionCooldown:0,
    hybridCharge:vehicle.class==='HYPERCAR'?1:0,
    inPit:false,pitDistance:0,pitRequested:false,pitService:0,pitServiced:false,pitSpeeding:0,pitStops:0,
  };
}
function torqueAt(v,rpm){
  // Smooth synthetic torque curve, capped by rated power; not a calibrated engine map.
  const r=clamp(rpm/v.redlineRPM,0,1.1);
  const curve=clamp(.52+.82*Math.sin(Math.PI*clamp(r,0,1))+.12*r,.48,1);
  return Math.min(v.torque*curve,v.power*1000/Math.max(80,rpm*TAU/60));
}
function tireVector(fx,fy,limit){
  const ratio=Math.hypot(fx,fy)/Math.max(1,limit);
  // Stability-oriented TC/ABS preserves lateral force rather than allowing full wheelspin.
  const lateral=clamp(fy,-limit*.96,limit*.96);
  const longitudinal=Math.sqrt(Math.max(0,limit*limit-lateral*lateral));
  return [clamp(fx,-longitudinal,longitudinal),lateral,ratio];
}
function updateGear(car,input,dt,autoShift){
  const v=car.vehicle;
  car.shiftCooldown=Math.max(0,car.shiftCooldown-dt);
  const coupledRPM=car.speed/v.wheelRadius*v.gears[car.gear-1]*v.finalDrive*60/TAU;
  if(car.shiftCooldown===0){
    let shift=input.shift;
    if(!shift && autoShift){
      if(coupledRPM>v.shiftRPM&&car.gear<v.gears.length)shift=1;
      else if(car.gear>1&&coupledRPM<v.shiftRPM*.47)shift=-1;
    }
    const next=clamp(car.gear+shift,1,v.gears.length);
    if(next!==car.gear){
      car.gear=next;
      car.shiftCooldown=.23;
    }
  }
  const locked=car.speed/v.wheelRadius*v.gears[car.gear-1]*v.finalDrive*60/TAU;
  const clutch=clamp(car.speed/8,0,1);
  const target=clamp(Math.max(v.idleRPM+input.throttle*1900*(1-clutch),locked),v.idleRPM,v.redlineRPM);
  car.rpm=smooth(car.rpm,target,dt,18);
}
function integrate(car,input,weather,track,dt,autoShift,wearScale=1,fuelScale=1){
  const v=car.vehicle;
  const pit=car.inPit?track.pit:null;
  const p=pit?pit.project(car.x,car.z):track.project(car.x,car.z,car.projection);
  if(!pit)car.projection=p.index;
  const beyond=!pit && Math.abs(p.offset)>p.width/2+.3;
  car.controls=input;
  // Off-road grass and tire temperature/wear reduce tire force; no per-wheel contact model.
  const tempFactor=clamp(1-Math.abs(car.tireTemp-86)*.003,.72,1);
  const mu=v.grip*weather.grip*(beyond?.43:1)*tempFactor*(1-car.tireWear*.22);
  const mass=v.mass+car.fuel*.74;
  const drag=.5*AIR_DENSITY*car.speed*car.speed*v.dragArea;
  const downforce=.5*AIR_DENSITY*car.speed*car.speed*v.liftArea;
  const transfer=mass*car.acceleration*v.cgHeight/v.wheelbase;
  const lf=v.wheelbase*(1-v.frontWeight),lr=v.wheelbase*v.frontWeight;
  car.frontLoad=Math.max(mass*GRAVITY*.08,mass*GRAVITY*v.frontWeight-transfer+downforce*v.aeroBalance);
  car.rearLoad=Math.max(mass*GRAVITY*.08,mass*GRAVITY*(1-v.frontWeight)+transfer+downforce*(1-v.aeroBalance));
  updateGear(car,input,dt,autoShift);
  car.steerAngle=smooth(car.steerAngle,input.steer*steeringLimit(car.speed),dt,11);
  const steer=car.steerAngle;
  const engineScale=1-car.damage*.6;
  const gearRatio=v.gears[car.gear-1]*v.finalDrive;
  const rpmCut=(car.speed/v.wheelRadius*gearRatio*60/TAU)>v.redlineRPM?0:1;
  const drive=input.throttle*(1-input.brake)*torqueAt(v,car.rpm)*gearRatio*(1-v.driveLoss)/v.wheelRadius*
    (car.shiftCooldown>.09?.26:1)*engineScale*rpmCut*(car.fuel>0?1:0);
  const engineBrake=(1-input.throttle)*gearRatio*12*clamp(car.speed/3,0,1);
  const brake=input.brake*v.brakeForce;
  const brakeMotion=clamp(car.speed/1.1,0,1);
  const rolling=mass*GRAVITY*(beyond?.075:.014)*clamp(car.speed/2,0,1);
  const frontSlip=Math.atan2(car.lateralSpeed+lf*car.yawRate,Math.max(2.8,car.speed))-steer;
  const rearSlip=Math.atan2(car.lateralSpeed-lr*car.yawRate,Math.max(2.8,car.speed));
  const frontLimit=mu*car.frontLoad,rearLimit=mu*car.rearLoad;
  // Combined slip friction circle. Saturating lateral response keeps the solver bounded.
  const fyF=-frontLimit*Math.tanh(frontSlip*v.cornerStiffness/Math.max(1,frontLimit));
  const fyR=-rearLimit*Math.tanh(rearSlip*v.cornerStiffness/Math.max(1,rearLimit));
  const [fxF,latF,utilF]=tireVector(-brake*v.brakeBias*brakeMotion,fyF,frontLimit);
  const [fxR,latR,utilR]=tireVector(drive-(brake*(1-v.brakeBias)*brakeMotion+engineBrake),fyR,rearLimit);
  const sin=Math.sin(steer),cos=Math.cos(steer);
  const gradientPoint=pit?pit.sample(Math.min(pit.length,p.distance+5)):track.sample(p.distance+5);
  const gradientBase=pit?p.y:track.sample(p.distance).y;
  const gradient=clamp((gradientPoint.y-gradientBase)/5,-.24,.24);
  const gradeForce=mass*GRAVITY*gradient*Math.cos(angleDelta(car.heading,p.heading));
  const forceX=fxF*cos-latF*sin+fxR-drag-rolling-gradeForce;
  const forceY=latF*cos+fxF*sin+latR;
  const oldSpeed=car.speed;
  const dv=forceX/mass+car.yawRate*car.lateralSpeed;
  car.speed=clamp(car.speed+dv*dt,0,130);
  // Kinematic low-speed blend avoids stiffness/singularities when approaching standstill.
  const kinematicYaw=car.speed*Math.tan(steer)/v.wheelbase;
  const blend=clamp((car.speed-2)/8,0,1);
  const rawYaw=lf*(latF*cos+fxF*sin)-lr*latR;
  const requestedYaw=clamp(kinematicYaw,-mu*GRAVITY/Math.max(4,car.speed),mu*GRAVITY/Math.max(4,car.speed));
  // Bounded yaw stabilisation moment approximates selective brake intervention.
  const yawError=car.yawRate-requestedYaw;
  const yawAssist=clamp(-Math.sign(yawError)*Math.max(0,Math.abs(yawError)-.10)*v.yawInertia*8,
    -rearLimit*lr*.65,rearLimit*lr*.65);
  const yawAcc=(rawYaw+yawAssist)/v.yawInertia;
  car.yawRate=clamp(lerp(smooth(car.yawRate,kinematicYaw,dt,10),car.yawRate+yawAcc*dt,blend),-3.5,3.5);
  const dy=forceY/mass-car.yawRate*car.speed;
  car.lateralSpeed=clamp(lerp(smooth(car.lateralSpeed,lr*kinematicYaw,dt,10),car.lateralSpeed+dy*dt,blend),-30,30);
  car.heading=wrap(car.heading+car.yawRate*dt+Math.PI,TAU)-Math.PI;
  const vel=worldVelocity(car);
  car.x+=vel.x*dt;car.z+=vel.z*dt;
  car.acceleration=smooth(car.acceleration,(car.speed-oldSpeed)/dt,dt,12);
  car.slipAngle=Math.max(Math.abs(frontSlip),Math.abs(rearSlip));
  car.slip=clamp(smooth(car.slip,Math.max(car.slipAngle*2.7,Math.max(utilF,utilR)-.75),dt,8),0,1);
  car.tireTemp=clamp(car.tireTemp+((car.slip*3.8+car.speed*.006)-(car.tireTemp-weather.trackTemperature)*.018)*dt,weather.trackTemperature,150);
  car.tireWear=clamp(car.tireWear+dt*(.000002+car.speed*.00000024+car.slip*.000035)*(beyond?1.6:1)*wearScale,0,1);
  car.brakeTemp=clamp(car.brakeTemp+(input.brake*car.speed*.65-(car.brakeTemp-weather.airTemperature)*.022)*dt,weather.airTemperature,900);
  car.fuel=clamp(car.fuel-(.0006+input.throttle*v.power*.000009)*dt*fuelScale,0,v.fuelCapacity);
  if(v.class==='HYPERCAR')car.hybridCharge=clamp(car.hybridCharge+dt*(input.brake*.009-input.throttle*.0025),0,1);
  if(pit){
    const q=pit.project(car.x,car.z);
    car.pitDistance=q.distance;car.y=q.y;
    const limit=pit.width/2-v.width*.35;
    if(Math.abs(q.offset)>limit){
      const sign=Math.sign(q.offset)||1;
      car.x=q.x+q.normalX*sign*limit;car.z=q.z+q.normalZ*sign*limit;
    }
    if(car.speed>pit.speedLimit){
      car.speed=Math.max(pit.speedLimit,car.speed-18*dt);
      car.pitSpeeding+=dt;
      if(car.pitSpeeding>1){car.penalty+=2;car.pitSpeeding=0;}
    }else car.pitSpeeding=0;
    car.offTrackTimer=0;
    return;
  }
  // Roadside barrier is represented by the same track offset as the rendered barrier.
  const q=track.project(car.x,car.z,car.projection);
  car.projection=q.index;car.y=q.y;
  const limit=q.width/2+4-v.width*.5;
  car.collisionCooldown=Math.max(0,car.collisionCooldown-dt);
  const offset=Math.abs(q.offset);
  if(offset>limit){
    const sign=Math.sign(q.offset)||1,nx=q.normalX*sign,nz=q.normalZ*sign;
    car.x=q.x+nx*limit;car.z=q.z+nz*limit;
    const velocity=worldVelocity(car),outward=velocity.x*nx+velocity.z*nz;
    if(outward>0){
      setWorldVelocity(car,(velocity.x-outward*1.1*nx)*.78,(velocity.z-outward*1.1*nz)*.78);
      if(outward>2&&car.collisionCooldown===0){
        car.damage=clamp(car.damage+outward*.006,0,.8);car.collisionCooldown=.4;
      }
    }
  }
  car.offTrackTimer=beyond?car.offTrackTimer+dt:0;
  if(car.offTrackTimer>1.2){car.trackLimits++;car.penalty+=1;car.offTrackTimer=0;}
}
function aiInput(car,sim){
  if(car.inPit){
    const pit=sim.track.pit;
    const p=pit.project(car.x,car.z);
    const target=pit.sample(Math.min(pit.length,p.distance+12));
    const bearing=Math.atan2(target.x-car.x,target.z-car.z);
    const error=angleDelta(bearing,car.heading);
    const steering=clamp(error*1.6,-1,1);
    const inBox=p.distance>=pit.boxStart&&p.distance<=pit.boxEnd;
    const targetSpeed=inBox&&!car.pitServiced?0:pit.speedLimit*.92;
    const e=targetSpeed-car.speed;
    return {throttle:clamp(e/3.5,0,1),brake:clamp(-e/3.2,0,1),steer:steering,shift:0,autoShift:true};
  }
  const track=sim.track;
  const p=track.project(car.x,car.z,car.projection);
  const v=car.vehicle;
  const headingError=angleDelta(track.sample(p.distance+8).heading,car.heading);
  const headingOpposed=Math.abs(headingError)>Math.PI*.60;
  let lane=0,trafficSpeed=Infinity;
  for(const other of sim.cars){
    if(other===car||other.finished)continue;
    const d=wrap(other.trackDistance-p.distance,track.length);
    const near=track.project(other.x,other.z,other.projection);
    if(d>2&&d<Math.max(13,car.speed*.95)&&Math.abs(near.offset-p.offset)<3){
      const passSide=near.offset>=0?-1:1;
      lane=passSide*Math.min(2.5,p.width*.22);
      if(Math.abs(p.offset-lane)>1.6)trafficSpeed=Math.min(trafficSpeed,other.speed+Math.max(1,(d-5)*.45));
    }
  }
  if(Math.abs(p.offset)>p.width/2-.4)lane=0;
  const look=clamp(7+car.speed*.44,7,33);
  const target=track.sample(p.distance+look);
  const tx=target.x+Math.cos(target.heading)*lane,tz=target.z-Math.sin(target.heading)*lane;
  const bearing=Math.atan2(tx-car.x,tz-car.z);
  const error=angleDelta(bearing,car.heading);
  const targetSteer=Math.atan2(2*v.wheelbase*Math.sin(error),Math.max(3,Math.hypot(tx-car.x,tz-car.z)));
  const steering=clamp(targetSteer/steeringLimit(car.speed),-1,1);
  let targetSpeed=75*car.skill;
  const grip=v.grip*sim.weather.grip;
  const horizon=Math.min(240,30+car.speed*3.3);
  for(let ahead=0;ahead<=horizon;ahead+=10){
    const s1=track.sample(p.distance+ahead-6),s2=track.sample(p.distance+ahead+6);
    const curvature=Math.abs(angleDelta(s2.heading,s1.heading))/12;
    if(curvature>.0001){
      // Conservative look-ahead braking, including forward stopping distance.
      const corner=Math.sqrt(grip*GRAVITY/curvature)*clamp(.71+car.skill*.1,.69,.9);
      targetSpeed=Math.min(targetSpeed,Math.sqrt(corner*corner+2*grip*GRAVITY*.57*ahead));
    }
  }
  if(Math.abs(error)>1.0||headingOpposed)targetSpeed=Math.min(targetSpeed,7);
  if(Math.abs(p.offset)>p.width/2-1)targetSpeed=Math.min(targetSpeed,16);
  targetSpeed=Math.min(targetSpeed,trafficSpeed);
  const e=targetSpeed-car.speed;
  return {throttle:clamp(e/4.2,0,1),brake:clamp(-e/5.2,0,1),steer:steering,shift:0,autoShift:true};
}
function ellipticalRadius(car,nx,nz){
  const forward=nx*Math.sin(car.heading)+nz*Math.cos(car.heading),right=nx*Math.cos(car.heading)-nz*Math.sin(car.heading);
  return 1/Math.sqrt((forward/(car.vehicle.length*.48))**2+(right/(car.vehicle.width*.52))**2);
}
function collideCars(cars){
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
    const a=cars[i],b=cars[j];if(a.finished||b.finished)continue;
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d>5.5||Math.abs(a.y-b.y)>2.5)continue;
    const nx=d>.001?dx/d:1,nz=d>.001?dz/d:0;
    const contact=ellipticalRadius(a,nx,nz)+ellipticalRadius(b,nx,nz);
    if(d>=contact)continue;
    const overlap=contact-d;
    a.x-=nx*overlap*.5;a.z-=nz*overlap*.5;
    b.x+=nx*overlap*.5;b.z+=nz*overlap*.5;
    const u=worldVelocity(a),v=worldVelocity(b);
    const closing=(u.x-v.x)*nx+(u.z-v.z)*nz;
    if(closing>0){
      const impulse=closing*.54;
      setWorldVelocity(a,u.x-nx*impulse,u.z-nz*impulse);
      setWorldVelocity(b,v.x+nx*impulse,v.z+nz*impulse);
      if(closing>2){a.damage=clamp(a.damage+closing*.003,0,.8);b.damage=clamp(b.damage+closing*.003,0,.8);}
    }
  }
}
function enterPit(car,track){
  const pit=track.pit;
  const start=pit.sample(0);
  car.inPit=true;car.pitRequested=false;car.pitDistance=0;car.pitService=0;car.pitServiced=false;car.pitSpeeding=0;
  car.pitEnteredDistance=car.trackDistance;
  car.x=start.x;car.z=start.z;car.y=start.y;car.heading=start.heading;
  car.speed=Math.min(car.speed,pit.speedLimit);car.lateralSpeed=0;car.yawRate=0;
}
function leavePit(car,track){
  const point=track.sample(track.pit.exitDistance);
  car.inPit=false;car.pitDistance=0;car.pitService=0;
  car.x=point.x;car.z=point.z;car.y=point.y;car.heading=point.heading;
  car.projection=point.index;car.trackDistance=point.distance;
  car.lateralSpeed=0;car.yawRate=0;
  if(car.pitEnteredDistance>track.length/2){
    car.progress=Math.max(car.progress,track.length*(car.lapCrossings+1)+point.distance);
  }else{
    car.progress=Math.max(car.progress,car.lapCrossings*track.length+point.distance);
  }
}
function servicePit(car,sim,dt){
  const pit=sim.track.pit;
  if(!car.inPit||car.pitServiced)return;
  if(car.pitDistance<pit.boxStart||car.pitDistance>pit.boxEnd||car.speed>1.4){car.pitService=0;return;}
  car.pitService+=dt;
  car.speed=0;car.lateralSpeed=0;
  if(car.pitService>=3.2){
    car.fuel=car.vehicle.fuelCapacity;
    car.tireWear=0;car.tireTemp=78;
    car.damage=clamp(car.damage*.35,0,.8);
    car.pitServiced=true;car.pitStops++;
    car.penalty+=0;
  }
}
function updatePitState(car,sim){
  const track=sim.track,pit=track.pit;
  if(car.inPit){
    servicePit(car,sim,FIXED_DT);
    if(car.pitDistance>=pit.length-1.5)leavePit(car,track);
    return;
  }
  if(!car.pitRequested||car.finished)return;
  const d=car.trackDistance;
  const nearEntry=d>track.length-pit.entryWindow||d<8;
  if(nearEntry)enterPit(car,track);
}
function updateProgress(car,sim,dt){
  if(car.inPit){
    car.lapTime=sim.time-car.lapStart;
    return;
  }
  const track=sim.track,p=track.project(car.x,car.z,car.projection);
  const delta=wrap(p.distance-car.trackDistance+track.length/2,track.length)-track.length/2;
  // Reject anomalous projection jumps at hairpins/parallel segments.
  if (Math.abs(delta)<Math.max(6,car.speed*dt*3+3)) car.progress+=delta;
  car.trackDistance=p.distance;car.projection=p.index;car.y=p.y;
  car.lapTime=sim.time-car.lapStart;
  const sector=Math.floor(p.distance/track.length*3)+1;
  if(sector===car.sector+1 && delta>0){
    car.sectorTimes[car.sector-1]=sim.time-car.sectorStart;car.sectorStart=sim.time;
  }
  car.sector=sector;car.sectorTime=sim.time-car.sectorStart;
  if(car.progress>=track.length*(car.lapCrossings+1)){
    car.lapCrossings++;
    car.lastLap=sim.time-car.lapStart;
    car.bestLap=car.bestLap===null?car.lastLap:Math.min(car.bestLap,car.lastLap);
    car.sectorTimes[2]=sim.time-car.sectorStart;
    car.lapStart=sim.time;car.sectorStart=sim.time;car.lapTime=0;
    car.lap=sim.mode==='practice'?car.lapCrossings+1:Math.min(sim.lapTarget,car.lapCrossings+1);
    if(sim.mode!=='practice' && car.lapCrossings>=sim.lapTarget){
      car.finished=true;car.finishTime=sim.time+car.penalty;car.controls=neutral();
    }
  }
}
function recovery(car,sim){
  const point=sim.track.sample(car.trackDistance);
  car.x=point.x;car.z=point.z;car.y=point.y;car.heading=point.heading;
  car.speed=0;car.lateralSpeed=0;car.yawRate=0;car.steerAngle=0;
  car.gear=1;car.rpm=car.vehicle.idleRPM;car.projection=point.index;
  car.controls=neutral();car.stuck=0;car.offTrackTimer=0;
  car.inPit=false;car.pitRequested=false;car.pitDistance=0;car.pitService=0;
  car.penalty+=3;
}
export function createSimulation(trackSpec,vehicleSpec,options={}){
  const track=createTrack(trackSpec),vehicle=validateVehicle(vehicleSpec);
  const modeAlias={'time-trial':'timeTrial',timeTrial:'timeTrial'};
  const rawMode=modeAlias[options.mode]||options.mode;
  const mode=['race','practice','timeTrial','qualifying','sprint','endurance'].includes(rawMode)?rawMode:'race';
  const fuelScale=mode==='endurance'?6:mode==='sprint'?2.2:1;
  const wearScale=mode==='endurance'?4:mode==='sprint'?1.8:1;
  const defaultOpponents=mode==='practice'||mode==='timeTrial'||mode==='qualifying'?0:5;
  const n=clamp(Math.floor(finite(options.opponents,defaultOpponents)),0,15);
  const lapTarget=clamp(Math.floor(finite(options.laps,2)),1,100);
  const difficulty=clamp(finite(options.difficulty,.8),.5,1);
  const gridSpacing=Math.min(7,track.length/(n+4));
  const player=mkCar(track,vehicle,'player','YOU',Math.min(track.length*.12,gridSpacing*2),0,1,true);
  const cars=[player];
  const palette=['#df5b5b','#54dbab','#49a1dc','#ead56d','#b38bed','#e9f4f6','#e28b58'];
  for(let i=0;i<n;i++){
    const base=vehicleCatalog[(i+(vehicleCatalog.findIndex(v=>v.id===vehicle.id)||0)+1)%vehicleCatalog.length]??vehicle;
    const distance=player.progress+((i%3===0)?1:-1)*(1+Math.floor(i/2))*gridSpacing;
    const lane=(i%2===0?1:-1)*Math.min(2.8,track.width*.24);
    cars.push(mkCar(track,{...base,color:palette[i%palette.length]},'ai-'+i,'DRIVER '+String(i+1).padStart(2,'0'),distance,lane,
      clamp(difficulty+(i%3-1)*.045,.5,1)));
  }
  const sim={track,cars,player,time:0,phase:'racing',weather:createWeather(options.weather),lapTarget,mode,autoShift:options.autoShift!==false,
    replay:{interval:12,frames:[]}};
  let accumulator=0,pendingShift=0,recordClock=0;
  function tick(input){
    sim.time+=FIXED_DT;weatherTick(sim.weather,sim.time,FIXED_DT);
    if(input.pit)player.pitRequested=true;
    for(const car of cars){
      if(car.finished)continue;
      if(!car.player&&!car.inPit&&!car.pitRequested&&(mode==='endurance'||mode==='sprint')){
        if(car.fuel<car.vehicle.fuelCapacity*.22||car.tireWear>.42||car.damage>.38)car.pitRequested=true;
      }
      if(car.player){
        integrate(car,input,sim.weather,track,FIXED_DT,input.autoShift??sim.autoShift,wearScale,fuelScale);
      }else{
        car.aiClock-=FIXED_DT;
        if(car.aiClock<=0){
          car.controls=aiInput(car,sim);car.aiClock=1/20;
        }
        integrate(car,car.controls,sim.weather,track,FIXED_DT,true,wearScale,fuelScale);
        car.stuck=car.speed<2&&car.controls.throttle>.4&&!car.inPit?car.stuck+FIXED_DT:0;
        if(car.stuck>7)recovery(car,sim);
      }
      updatePitState(car,sim);
    }
    collideCars(cars);
    for(const car of cars)if(!car.finished)updateProgress(car,sim,FIXED_DT);
    recordClock++;
    if(recordClock>=sim.replay.interval){
      recordClock=0;
      if(sim.replay.frames.length<24000){
        sim.replay.frames.push({t:sim.time,cars:cars.map(c=>[c.id,c.x,c.z,c.y,c.heading,c.speed,c.gear,c.rpm,c.inPit?1:0])});
      }
    }
    if(player.finished)sim.phase='finished';
  }
  sim.step=(dt,input={})=>{
    if(sim.phase!=='racing'||!Number.isFinite(dt)||dt<=0)return sim;
    accumulator+=Math.min(dt,.25);
    const cmd=normalized(input);
    if(cmd.shift)pendingShift=cmd.shift;
    while(accumulator+1e-10>=FIXED_DT && sim.phase==='racing'){
      cmd.shift=pendingShift;pendingShift=0;
      tick(cmd);cmd.shift=0;accumulator-=FIXED_DT;
    }
    return sim;
  };
  sim.resetPlayer=()=>{if(!player.finished)recovery(player,sim);};
  sim.requestPit=()=>{if(!player.finished&&!player.inPit)player.pitRequested=true;};
  sim.standings=()=>[...cars].sort((a,b)=>{
    if(mode==='qualifying'){
      const aLap=a.bestLap??Infinity,bLap=b.bestLap??Infinity;
      if(aLap!==bLap)return aLap-bLap;
    }
    if(a.finished!==b.finished)return a.finished?-1:1;
    if(a.finished&&b.finished)return a.finishTime-b.finishTime;
    return b.progress-a.progress;
  }).map((c,i)=>({id:c.id,name:c.name,vehicle:c.vehicle,class:c.vehicle.class,position:i+1,lap:c.lap,progress:c.progress,
    bestLap:c.bestLap,lastLap:c.lastLap,time:c.finishTime,finished:c.finished,penalty:c.penalty,player:c.player,
    pitStops:c.pitStops,inPit:c.inPit}));
  sim.results=()=>sim.standings();
  sim.snapshot=()=>({time:sim.time,phase:sim.phase,weather:{...sim.weather},cars:cars.map(c=>({
    id:c.id,x:c.x,z:c.z,y:c.y,heading:c.heading,speed:c.speed,rpm:c.rpm,gear:c.gear,progress:c.progress,
    lap:c.lap,bestLap:c.bestLap,damage:c.damage,fuel:c.fuel,finished:c.finished,inPit:c.inPit,pitStops:c.pitStops
  }))});
  return sim;
}
