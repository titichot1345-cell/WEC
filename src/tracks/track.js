/** Closed, metre-scale track. Coordinates: x east/right, z forward/north, y up. */
const TAU = 2 * Math.PI;
const STEP = 5; // subdivision improves local spatial queries, doesn't rescale source data
const CELL = 48;
const wrap = (v, period) => ((v % period) + period) % period;
const lerp = (a, b, t) => a + (b - a) * t;
const angleDelta = (a, b) => wrap(a - b + Math.PI, TAU) - Math.PI;

export function createTrack(spec) {
  if (!spec || !Array.isArray(spec.points) || spec.points.length < 3 || !Number.isFinite(spec.width) || spec.width < 4 || spec.width > 80) {
    throw new TypeError('Track requires a positive width and at least three points');
  }
  if (spec.points.length > 100000) throw new RangeError('Track point budget exceeded');
  const raw = [];
  for (const p of spec.points) {
    if (!Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2] ?? 0)) {
      throw new TypeError('Non-finite track coordinate');
    }
    const point = { x: p[0], z: p[1], y: p[2] ?? 0 };
    const prev = raw.at(-1);
    if (!prev || Math.hypot(point.x - prev.x, point.z - prev.z) > .01) raw.push(point);
  }
  if (raw.length > 1 && Math.hypot(raw[0].x - raw.at(-1).x, raw[0].z - raw.at(-1).z) < .01) raw.pop();
  if (raw.length < 3) throw new RangeError('Degenerate track');
  const points = [];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP));
    if (points.length + count > 150000) throw new RangeError('Track segment budget exceeded');
    for (let j = 0; j < count; j++) {
      const t = j / count;
      points.push({ x: lerp(a.x,b.x,t), z: lerp(a.z,b.z,t), y: lerp(a.y,b.y,t) });
    }
  }
  let length = 0;
  const segments = [], cells = new Map();
  const register = (key, n) => {
    const bucket = cells.get(key);
    if (bucket) bucket.push(n); else cells.set(key,[n]);
  };
  const cellKey = (i,j) => i+','+j;
  for (let index=0; index<points.length; index++) {
    const a = points[index], b = points[(index+1)%points.length];
    const dx = b.x-a.x, dz=b.z-a.z, len=Math.hypot(dx,dz);
    const seg={ a,b,dx,dz,len,start:length,heading:Math.atan2(dx,dz) };
    segments.push(seg);
    length += len;
    for (let x=Math.floor(Math.min(a.x,b.x)/CELL); x<=Math.floor(Math.max(a.x,b.x)/CELL);x++) {
      for (let z=Math.floor(Math.min(a.z,b.z)/CELL);z<=Math.floor(Math.max(a.z,b.z)/CELL);z++) register(cellKey(x,z),index);
    }
  }
  if (!Number.isFinite(length) || length < 20) throw new RangeError('Track too short');
  for(let i=0;i<points.length;i++){
    const prev=segments[wrap(i-1,segments.length)].heading, cur=segments[i].heading;
    points[i].heading=prev+angleDelta(cur,prev)*.5;
    points[i].width=spec.width;
    points[i].distance=segments[i].start;
  }
  const locate = d => {
    let lo=0,hi=segments.length-1;
    while(lo<hi){const mid=(lo+hi+1)>>1;if(segments[mid].start<=d)lo=mid;else hi=mid-1;}
    return lo;
  };
  function sample(distance) {
    if (!Number.isFinite(distance)) throw new TypeError('Invalid track distance');
    const d=wrap(distance,length), index=locate(d),s=segments[index], t=(d-s.start)/s.len;
    const next=points[(index+1)%points.length];
    return { x:lerp(s.a.x,s.b.x,t), z:lerp(s.a.z,s.b.z,t), y:lerp(s.a.y,s.b.y,t),
      heading:s.a.heading+angleDelta(next.heading,s.a.heading)*t,
      width:spec.width,distance:d,index };
  }
  function project(x,z,hint) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('Invalid position');
    let best=Infinity, bestIndex=0,bestT=0;
    function examine(i) {
      const s=segments[i];
      const t=Math.max(0,Math.min(1,((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)/(s.len*s.len)));
      const ex=x-(s.a.x+t*s.dx),ez=z-(s.a.z+t*s.dz),d2=ex*ex+ez*ez;
      if(d2<best){best=d2;bestIndex=i;bestT=t;}
    }
    // Continuity on parallel roads; only expand search if genuinely away from hinted branch.
    if(Number.isInteger(hint) && hint>=0 && hint<segments.length){
      for(let j=-16;j<=16;j++)examine(wrap(hint+j,segments.length));
    }
    if(best>(spec.width/2+8)**2) {
      const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        for(const index of cells.get(cellKey(cx+i,cz+j))??[]) examine(index);
      }
    }
    if(!Number.isFinite(best) || best>CELL*CELL)for(let i=0;i<segments.length;i++)examine(i);
    const s=segments[bestIndex],t=bestT,px=lerp(s.a.x,s.b.x,t),pz=lerp(s.a.z,s.b.z,t);
    const offset=(x-px)*Math.cos(s.heading)-(z-pz)*Math.sin(s.heading);
    return {x:px,z:pz,y:lerp(s.a.y,s.b.y,t),distance:wrap(s.start+s.len*t,length),
      heading:s.heading,width:spec.width,index:bestIndex,offset,normalX:Math.cos(s.heading),normalZ:-Math.sin(s.heading),distanceToTrack:Math.sqrt(best)};
  }
  const bounds=points.reduce((b,p)=>({
    minX:Math.min(b.minX,p.x),maxX:Math.max(b.maxX,p.x),
    minZ:Math.min(b.minZ,p.z),maxZ:Math.max(b.maxZ,p.z),
    minY:Math.min(b.minY,p.y),maxY:Math.max(b.maxY,p.y)
  }),{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity,minY:Infinity,maxY:-Infinity});
  const pit=buildPit({sample,width:spec.width,length,status:spec.pitLaneStatus});
  return {id:spec.id,name:spec.name,description:spec.description,source:spec.source,license:spec.license,
    accuracy:spec.accuracy,officialLength:spec.officialLength,width:spec.width,length,points,bounds,
    barrierOffset:spec.width/2+4,sample,project,pit };
}

function buildPit(track){
  // Playable pit corridor offset from the start straight. Not a surveyed pit lane.
  const entryBack=150, exitAhead=210, spacing=4;
  const span=entryBack+exitAhead;
  const count=Math.max(8,Math.ceil(span/spacing));
  const lane=track.width/2+9.5;
  const points=[];
  for(let i=0;i<=count;i++){
    const t=i/count;
    const along=-entryBack+span*t;
    const p=track.sample(along);
    const blend=t<0.14?t/0.14:t>0.86?(1-t)/0.14:1;
    const offset=track.width/2+1.4+blend*(lane-(track.width/2+1.4));
    points.push({
      x:p.x+Math.cos(p.heading)*offset,
      z:p.z-Math.sin(p.heading)*offset,
      y:p.y, heading:p.heading, distance:t*span
    });
  }
  let pitLength=0;
  const segments=[];
  for(let i=0;i<points.length-1;i++){
    const a=points[i], b=points[i+1];
    const dx=b.x-a.x, dz=b.z-a.z, len=Math.hypot(dx,dz)||1e-6;
    segments.push({a,b,dx,dz,len,start:pitLength,heading:Math.atan2(dx,dz)});
    pitLength+=len;
    points[i].distance=segments[i].start;
  }
  points.at(-1).distance=pitLength;
  const samplePit=distance=>{
    const d=Math.max(0,Math.min(pitLength,distance));
    let index=segments.length-1;
    for(let i=0;i<segments.length;i++) if(segments[i].start+segments[i].len>=d){index=i;break;}
    const s=segments[index], t=Math.max(0,Math.min(1,(d-s.start)/s.len));
    return {x:lerp(s.a.x,s.b.x,t),z:lerp(s.a.z,s.b.z,t),y:lerp(s.a.y,s.b.y,t),
      heading:s.heading,distance:d,index,width:8};
  };
  const projectPit=(x,z)=>{
    let best=Infinity, bestIndex=0, bestT=0;
    for(let i=0;i<segments.length;i++){
      const s=segments[i];
      const t=Math.max(0,Math.min(1,((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)/(s.len*s.len)));
      const ex=x-(s.a.x+t*s.dx), ez=z-(s.a.z+t*s.dz), d2=ex*ex+ez*ez;
      if(d2<best){best=d2;bestIndex=i;bestT=t;}
    }
    const s=segments[bestIndex], px=lerp(s.a.x,s.b.x,bestT), pz=lerp(s.a.z,s.b.z,bestT);
    const offset=(x-px)*Math.cos(s.heading)-(z-pz)*Math.sin(s.heading);
    return {x:px,z:pz,y:lerp(s.a.y,s.b.y,bestT),distance:s.start+s.len*bestT,heading:s.heading,
      index:bestIndex,offset,width:8,normalX:Math.cos(s.heading),normalZ:-Math.sin(s.heading)};
  };
  return {points,segments,length:pitLength,width:8,speedLimit:22.2,
    entryWindow:28, exitDistance:exitAhead-12,
    boxStart:pitLength*0.46, boxEnd:pitLength*0.58,
    status:track.status||'Estimated synthetic pit corridor; not surveyed.',
    sample:samplePit, project:projectPit};
}
