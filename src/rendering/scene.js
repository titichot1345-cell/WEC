import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const material = (color, roughness = .83, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const seeded = (seed) => () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
};

function geometryMesh(vertices, colors, indices, mat) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (indices) geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function trackSamples(track) {
  const spacing = track.length > 6000 ? 7.5 : track.length > 2500 ? 5.2 : 3.2;
  const count = Math.max(40, Math.ceil(track.length / spacing));
  return Array.from({ length: count + 1 }, (_, index) => {
    const s = index * track.length / count;
    const p = track.sample(s % track.length);
    return { ...p, s, width: p.width || track.width || 12, slope: 0 };
  });
}

function offsetPoint(point, offset, height = 0) {
  return [
    point.x + Math.cos(point.heading) * offset,
    point.y + height,
    point.z - Math.sin(point.heading) * offset,
  ];
}

/* Cross-section ribbons always use simulation meters and the same normals as collision projection. */
function ribbon(points, offsetA, offsetB, heightA, heightB, mat, colorAt = null, select = null) {
  const vertices = [], indices = [], colors = colorAt ? [] : null;
  for (let i = 0; i < points.length - 1; i++) {
    if (select && !select(i, points[i])) continue;
    const a = points[i], b = points[i + 1], start = vertices.length / 3;
    vertices.push(...offsetPoint(a, offsetA(a), heightA(a)),
      ...offsetPoint(a, offsetB(a), heightB(a)),
      ...offsetPoint(b, offsetA(b), heightA(b)),
      ...offsetPoint(b, offsetB(b), heightB(b)));
    indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
    if (colors) {
      const c = colorAt(i, a);
      for (let j = 0; j < 4; j++) colors.push(c.r, c.g, c.b);
    }
  }
  return geometryMesh(vertices, colors, indices, mat);
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function roundedGeometry(w, h, l, radius = .1) {
  return new RoundedBoxGeometry(w, h, l, 2, Math.min(radius, w / 2, h / 2, l / 2));
}

function mergePieces(group, pieces) {
  for (const [mat, geometries] of pieces) {
    const combined = mergeGeometries(geometries, false);
    for (const geometry of geometries) geometry.dispose();
    if (!combined) continue;
    const mesh = new THREE.Mesh(combined, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function makeCar(vehicle = {}, index = 0) {
  const root = new THREE.Group(), body = new THREE.Group(), upper = new THREE.Group();
  root.add(body, upper);
  const prototype = /prototype|hypercar|lmp/i.test(vehicle.class || '') || vehicle.id?.includes('proto');
  const length = Number(vehicle.length) || (prototype ? 4.9 : 4.6);
  const width = Number(vehicle.width) || 1.94;
  const height = Number(vehicle.height) || (prototype ? 1.06 : 1.28);
  const wheelbase = Number(vehicle.wheelbase) || length * .61;
  const scale = { x: width / 2, y: height / 1.25, z: length / 4.7 };
  const paint = material(vehicle.color || ['#ef4b36', '#e8b544', '#3e9ef3'][index % 3], .66, .04);
  const cream = material('#eee7d0', .84);
  const graphite = material('#202b32', .85);
  const glass = material('#203b4a', .28, .14);
  const lamps = new THREE.MeshStandardMaterial({ color: '#fff3be', emissive: '#ffe088', emissiveIntensity: .45, roughness: .5 });
  const tailLamps = new THREE.MeshStandardMaterial({ color: '#d73f36', emissive: '#e12e24', emissiveIntensity: .25, roughness: .7 });
  const tireMaterial = material('#202326', .95);
  const wheelMaterial = material('#a7a9a4', .53, .3);
  const pieces = new Map(), topPieces = new Map();
  function part(mat, sizes, pos, options = {}) {
    const geom = options.sphere ? new THREE.IcosahedronGeometry(1, 2) :
      roundedGeometry(sizes[0], sizes[1], sizes[2], options.radius ?? .12);
    if (options.sphere) geom.scale(sizes[0] / 2, sizes[1] / 2, sizes[2] / 2);
    if (options.rotateX) geom.rotateX(options.rotateX);
    if (options.rotateY) geom.rotateY(options.rotateY);
    geom.translate(...pos); geom.scale(scale.x, scale.y, scale.z);
    const target = options.top ? topPieces : pieces;
    if (!target.has(mat)) target.set(mat, []);
    target.get(mat).push(geom);
  }
  // The bespoke silhouette is sculpted from a few soft clay volumes: closed GT or low prototype.
  part(graphite, [1.92, .21, 4.55], [0, .22, 0], { radius: .1 });
  part(paint, [1.88, .57, 4.42], [0, .51, .03], { radius: .26 });
  part(paint, [1.93, .26, 1.58], [0, .66, 1.33], { radius: .12, rotateX: .035 });
  part(paint, [1.9, .34, 1.3], [0, .63, -1.5], { radius: .16 });
  part(graphite, [1.96, .12, .51], [0, .18, 2.14], { radius: .055 });
  part(graphite, [1.94, .16, .45], [0, .19, -2.12], { radius: .07 });
  part(cream, [.42, .04, 1.17], [0, .807, 1.43], { radius: .02 });
  part(graphite, [1.19, .15, .12], [0, .47, 2.235], { radius: .06 });
  for (const side of [-1, 1]) {
    part(paint, [.54, .62, 1.02], [side * .74, .48, wheelbase * .5 / scale.z], { radius: .25 });
    part(paint, [.55, .60, 1.04], [side * .74, .47, -wheelbase * .5 / scale.z], { radius: .25 });
    part(cream, [.21, .08, 1.9], [side * .93, .37, -.05], { radius: .04 });
    part(graphite, [.11, .27, .95], [side * .97, .49, -.13], { radius: .05 });
    part(lamps, [.41, .13, .23], [side * .68, .67, 2.12], { radius: .06, rotateY: side * -.12 });
    part(tailLamps, [.54, .11, .14], [side * .6, .66, -2.22], { radius: .05 });
    part(graphite, [.07, .54, .17], [side * .72, .84, -1.75], { radius: .03 });
    part(graphite, [.31, .1, .22], [side * 1.02, .83, .49], { radius: .04, top: true });
  }
  if (prototype) {
    part(glass, [.94, .57, 1.99], [0, .97, .1], { sphere: true, top: true });
    part(paint, [.58, .08, .84], [0, 1.25, -.16], { radius: .04, top: true });
    part(paint, [.11, .48, 1.33], [0, .97, -1.28], { radius: .05, top: true });
    for (const side of [-1, 1]) {
      part(graphite, [.37, .09, .85], [side * .65, .825, -.57], { radius: .035 });
      part(paint, [.28, .1, .72], [side * .77, .85, 1.52], { radius: .045 });
    }
  } else {
    part(glass, [1.39, .67, 2.15], [0, .91, -.18], { sphere: true, top: true });
    part(paint, [1.21, .13, 1.08], [0, 1.22, -.28], { radius: .065, top: true });
    part(paint, [.11, .42, 1.05], [.63, 1.0, -.35], { radius: .045, rotateX: .1, top: true });
    part(paint, [.11, .42, 1.05], [-.63, 1.0, -.35], { radius: .045, rotateX: .1, top: true });
    part(graphite, [.8, .045, .42], [0, .831, .68], { radius: .02, top: true });
  }
  part(graphite, [1.98, .13, .48], [0, 1.09, -1.93], { radius: .06 });
  for (const side of [-1, 1]) part(paint, [.1, .25, .59], [side * .99, 1.1, -1.94], { radius: .045 });
  mergePieces(body, pieces); mergePieces(upper, topPieces);

  const wheelRadius = .34 * scale.y, wheelWidth = .24 * scale.x;
  const wheels = [];
  for (const axle of [-1, 1]) for (const side of [-1, 1]) {
    const wheel = new THREE.Group();
    wheel.position.set(side * (width * .44), wheelRadius, axle * wheelbase / 2);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18, 1), tireMaterial);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    tire.receiveShadow = true; wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * .63, wheelRadius * .63, wheelWidth * 1.03, 12), wheelMaterial);
    rim.rotation.z = Math.PI / 2; rim.castShadow = true; wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * .23, wheelRadius * .23, wheelWidth * 1.07, 8), graphite);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    root.add(wheel); wheels.push({ wheel, front: axle === 1 });
  }
  const dash = new THREE.Group();
  const dashboard = box(width * .65, .14, .32, graphite, 0, height * .66, .55);
  dash.add(dashboard);
  const steering = new THREE.Mesh(new THREE.TorusGeometry(.18, .028, 6, 16), graphite);
  steering.position.set(-.18, height * .67, .34);
  dash.add(steering);
  const screen = box(.25, .08, .025, material('#152630', .35), -.18, height * .78, .47);
  dash.add(screen); dash.visible = false; root.add(dash);
  root.userData = { upper, body, dash, wheels, length, width, height, lamps, tailLamps };
  return root;
}

function seededTerrain(track, samples, root) {
  const xValues = samples.map(p => p.x), zValues = samples.map(p => p.z);
  const minX = Math.min(...xValues) - 200, maxX = Math.max(...xValues) + 200;
  const minZ = Math.min(...zValues) - 200, maxZ = Math.max(...zValues) + 200;
  const minY = Math.min(...samples.map(p => p.y));
  const dX = maxX - minX, dZ = maxZ - minZ;
  const step = Math.max(dX, dZ) > 2800 ? 48 : 28;
  const cols = clamp(Math.ceil(dX / step), 20, 72);
  const rows = clamp(Math.ceil(dZ / step), 20, 72);
  // Approximate landscaped terrain only. Track heights and barriers come from simulation samples.
  const refs = samples.filter((_, i) => i % (samples.length > 1800 ? 10 : 6) === 0);
  const vertices = [], indices = [], colors = [];
  const baseColor = new THREE.Color('#6b9c63'), noiseColor = new THREE.Color('#94b977');
  for (let iz = 0; iz <= rows; iz++) {
    for (let ix = 0; ix <= cols; ix++) {
      const x = lerp(minX, maxX, ix / cols), z = lerp(minZ, maxZ, iz / rows);
      let nearest = refs[0], best = Infinity;
      for (let i = 0; i < refs.length; i++) {
        const r = refs[i], d2 = (r.x - x) ** 2 + (r.z - z) ** 2;
        if (d2 < best) { nearest = r; best = d2; }
      }
      const distance = Math.sqrt(best);
      // Recess each tile sufficiently near the road to avoid grass covering the racing surface.
      const undulation = Math.sin(x * .028) * 1.6 + Math.cos(z * .024) * 1.7 + Math.sin((x + z) * .009) * 4.1;
      const recession = 2.4 + Math.max(0, distance - 24) * .052;
      const y = Math.max(minY - 35, nearest.y - recession + undulation * clamp((distance - 29) / 60, 0, 1));
      vertices.push(x, y, z);
      const color = baseColor.clone().lerp(noiseColor, .5 + .14 * Math.sin(x / 40) + .11 * Math.cos(z / 31));
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let iz = 0; iz < rows; iz++) for (let ix = 0; ix < cols; ix++) {
    const a = iz * (cols + 1) + ix, b = a + cols + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  root.add(geometryMesh(vertices, colors, indices, mat));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(dX + 14000, dZ + 14000), material('#789c74'));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((minX + maxX) / 2, minY - 36, (minZ + maxZ) / 2);
  ground.receiveShadow = true;
  root.add(ground);
  return { minX, maxX, minZ, maxZ, minY };
}

function trackMeshes(track, root) {
  const points = trackSamples(track);
  seededTerrain(track, points, root);
  const sideMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: .93, side: THREE.DoubleSide });
  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#d9dbe0', roughness: .93, side: THREE.DoubleSide });
  const roadA = new THREE.Color('#555960'), roadB = new THREE.Color('#62656b');
  const road = ribbon(points, p => -p.width / 2, p => p.width / 2,
    () => .035, () => .035, roadMat, i => roadA.clone().lerp(roadB, (Math.sin(i * .07) + 1) * .16));
  root.add(road);
  const white = sideMat('#e9e7d4'), apron = sideMat('#b7aa8c');
  const shoulder = sideMat('#7ea765'), outerGrass = sideMat('#769f68');
  const kerbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide });
  const red = new THREE.Color('#d4493d'), kerbWhite = new THREE.Color('#f1dfc1');
  const rail = sideMat('#b6bfc0'), railDark = sideMat('#77888b'), railCap = sideMat('#d8d4bf');
  const curvature = points.map((p, i) => {
    const prev = points[Math.max(0, i - 4)], next = points[Math.min(points.length - 1, i + 4)];
    return Math.atan2(Math.sin(next.heading - prev.heading), Math.cos(next.heading - prev.heading));
  });
  for (const side of [-1, 1]) {
    const o = (width) => p => side * (p.width / 2 + width);
    root.add(ribbon(points, o(-.15), o(.02), () => .061, () => .061, white));
    root.add(ribbon(points, o(.03), o(1.4), () => .012, () => -.026, apron));
    root.add(ribbon(points, o(1.4), o(5.0), () => -.026, () => -.11, shoulder));
    // Outer grass drops below the nearby landscape and joins the terrain.
    root.add(ribbon(points, o(5), o(27), () => -.11, () => -3.8, outerGrass));
    root.add(ribbon(points, o(.08), o(.83), () => .074, () => .102, kerbMat,
      i => i % 2 === 0 ? red : kerbWhite, i => Math.abs(curvature[i]) > .095));
    // Collision barrier is 4 m beyond the edge. It is a visible extrusion, not a decal.
    root.add(ribbon(points, o(4), o(4), () => .02, () => .94, railDark));
    root.add(ribbon(points, o(3.97), o(3.97), () => .29, () => .7, rail));
    root.add(ribbon(points, o(3.93), o(4.13), () => .96, () => .96, railCap));
  }
  const base = new THREE.MeshStandardMaterial({ color: '#6c7979', roughness: .78 });
  const spacing = 12, count = Math.ceil(track.length / spacing);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, 1.15, .17), base, count * 2);
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(1,1,1);
  let index = 0;
  for (let i = 0; i < count; i++) {
    const p = track.sample(i * track.length / count);
    for (const side of [-1, 1]) {
      pos.fromArray(offsetPoint(p, side * (p.width / 2 + 4.05), .52));
      q.setFromAxisAngle(new THREE.Vector3(0,1,0), p.heading);
      matrix.compose(pos, q, scl); posts.setMatrixAt(index++, matrix);
    }
  }
  posts.receiveShadow = true; root.add(posts);

  // Timing line and starting grid painted on the same road ribbon.
  const checkerSize = .8, p = track.sample(0);
  const tiles = Math.max(8, Math.floor(p.width / checkerSize)), tileWidth = p.width / tiles;
  const startWhite = sideMat('#edebdc'), startBlack = sideMat('#34393c');
  for (let x = 0; x < tiles; x++) for (let row = 0; row < 2; row++) {
    const stripe = box(tileWidth + .005, .018, checkerSize, (x + row) % 2 ? startWhite : startBlack);
    const localX = -p.width / 2 + tileWidth * (x + .5), localZ = (row - .5) * checkerSize;
    stripe.position.fromArray(offsetPoint(p, localX, .068));
    stripe.position.x += Math.sin(p.heading) * localZ;
    stripe.position.z += Math.cos(p.heading) * localZ;
    stripe.rotation.y = p.heading; stripe.castShadow = false;
    root.add(stripe);
  }
  const paint = sideMat('#eee7d5');
  for (let i = 1; i <= 8; i++) {
    const s = track.sample((track.length - 8 * i) % track.length);
    for (let side of [-1, 1]) {
      const g = box(2.26, .018, .13, paint), off = side * s.width * .24;
      g.position.fromArray(offsetPoint(s, off, .065));
      g.rotation.y = s.heading; g.castShadow = false; root.add(g);
    }
  }

  // Stylized timing gantry and small trackside paddock. These are original, not copied buildings.
  const gantryPoint = track.sample(8 % track.length);
  const gantry = new THREE.Group(), gantryMaterial = material('#35454d', .72), accent = material('#dd7341');
  gantry.position.set(gantryPoint.x, gantryPoint.y, gantryPoint.z);
  gantry.rotation.y = gantryPoint.heading;
  const half = gantryPoint.width / 2 + 2.75;
  gantry.add(box(.45, 4.8, .48, gantryMaterial, -half, 2.4, 0),
    box(.45, 4.8, .48, gantryMaterial, half, 2.4, 0),
    box(half * 2 + .45, .63, .53, gantryMaterial, 0, 4.65, 0),
    box(half * 2 + .45, .12, .56, accent, 0, 5.02, 0));
  const signal = material('#7b2625', .56);
  for (let i = 0; i < 5; i++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.127, 10, 7), signal);
    lamp.position.set((i - 2) * .49, 4.65, -.28); gantry.add(lamp);
  }
  root.add(gantry);
  addVegetation(points, root, track);
  if (track.pit?.points?.length > 2) {
    const pitPoints = track.pit.points.map(p => ({ ...p, width: track.pit.width }));
    const pitMat = new THREE.MeshStandardMaterial({ color: '#6d7178', roughness: .9, side: THREE.DoubleSide });
    root.add(ribbon(pitPoints, p => -p.width / 2, p => p.width / 2, () => .04, () => .04, pitMat));
    const box = track.pit.sample((track.pit.boxStart + track.pit.boxEnd) / 2);
    const bay = boxMesh(3.2, .05, 7.2, sideMat('#d8c27a'), 0, 0, 0);
    bay.position.set(box.x, box.y + .06, box.z);
    bay.rotation.y = box.heading;
    bay.castShadow = false;
    root.add(bay);
  }
  return { roadMat, road, points };
}

function boxMesh(w, h, d, mat, x, y, z) {
  return box(w, h, d, mat, x, y, z);
}

function addVegetation(points, root, track) {
  const random = seeded(372831);
  const treePoints = [];
  const stride = points.length > 1800 ? 22 : 15;
  for (let i = 0; i < points.length - 1; i += stride) {
    const p = points[i];
    for (const side of [-1, 1]) {
      const offset = side * (p.width / 2 + 10 + random() * 9);
      if (i < 16 || i > points.length - 16) continue;
      const [x, y, z] = offsetPoint(p, offset, -.65 - random() * 1.2);
      // Skip decor if another part of a hairpin is near this proposed location.
      const nearest = track.project(x, z);
      if (nearest && Math.abs(nearest.offset) < (nearest.width || track.width) / 2 + 7) continue;
      treePoints.push({ x, y, z, height: 4.2 + random() * 4.8, width: 2 + random() * 2.4 });
    }
  }
  const trunkMat = material('#977151', .94);
  const crownMat = material('#638f4e', .92);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.21, .33, 1, 6), trunkMat, treePoints.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), crownMat, treePoints.length * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sz = new THREE.Vector3();
  treePoints.forEach((tree, i) => {
    pos.set(tree.x, tree.y + tree.height * .25, tree.z);
    sz.set(tree.width * .23, tree.height * .5, tree.width * .23);
    m.compose(pos, q, sz); trunks.setMatrixAt(i, m);
    pos.set(tree.x, tree.y + tree.height * .68, tree.z);
    sz.set(tree.width * .69, tree.height * .42, tree.width * .69);
    m.compose(pos, q, sz); crowns.setMatrixAt(i * 2, m);
    crowns.setColorAt(i * 2, new THREE.Color().setHSL(.23 + random() * .09, .25 + random() * .11, .38 + random() * .12));
    pos.set(tree.x + tree.width * .44, tree.y + tree.height * .57, tree.z - tree.width * .22);
    sz.set(tree.width * .49, tree.height * .26, tree.width * .5);
    m.compose(pos, q, sz); crowns.setMatrixAt(i * 2 + 1, m);
    crowns.setColorAt(i * 2 + 1, new THREE.Color().setHSL(.26, .25, .42 + random() * .09));
  });
  trunks.receiveShadow = true; crowns.receiveShadow = true;
  root.add(trunks, crowns);

  // A lightweight miniature landscape: sparse simple grandstand/building blocks near the grid.
  const start = track.sample(Math.min(45, track.length / 8));
  const paddock = new THREE.Group();
  paddock.position.fromArray(offsetPoint(start, -(start.width / 2 + 15), -.36));
  paddock.rotation.y = start.heading;
  const concrete = material('#c2bcaa'), roof = material('#6e8285'), warm = material('#bca07d');
  for (let i = 0; i < 3; i++) {
    paddock.add(box(7.8, 2.5, 7, concrete, 0, 1.3, i * 8.1),
      box(8.1, .24, 7.3, roof, 0, 2.65, i * 8.1),
      box(.12, 1.5, 4.7, warm, 3.96, 1.05, i * 8.1));
  }
  root.add(paddock);
}

function makeSky() {
  const uniforms = {
    top: { value: new THREE.Color('#80bfd0') },
    horizon: { value: new THREE.Color('#e4dabc') },
    sunColor: { value: new THREE.Color('#ffefd0') },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vDirection; void main(){ vDirection=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDirection; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor;
      void main(){vec3 d=normalize(vDirection); float h=smoothstep(-0.12,.74,d.y);
      vec3 col=mix(horizon,top,h); float glow=pow(max(dot(d, normalize(vec3(-.38,.35,.63))),0.0),36.0);
      col=mix(col,sunColor,glow*.65); gl_FragColor=vec4(col,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

function makeRain() {
  const count = 180, positions = new Float32Array(count * 6), random = seeded(9034);
  const seeds = Array.from({ length: count }, () => [random(), random(), random()]);
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('position', attribute);
  const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#b7d7ed', opacity: .42, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false; mesh.visible = false;
  return { mesh, update(time, intensity, player) {
    mesh.visible = intensity > .025;
    if (!mesh.visible) return;
    mesh.material.opacity = .22 + intensity * .28;
    geometry.setDrawRange(0, Math.floor(count * intensity) * 2);
    for (let i = 0; i < count; i++) {
      const [a,b,c] = seeds[i], x = (a - .5) * 38, y = ((b - time * .67) % 1 + 1) % 1 * 18, z = (c - .5) * 38;
      positions.set([player.x + x, player.y + y, player.z + z, player.x + x + .1, player.y + y - .64, player.z + z], i * 6);
    }
    attribute.needsUpdate = true;
  }};
}

function disposeObject(root) {
  const geometries = new Set(), materials = new Set();
  root.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) (Array.isArray(node.material) ? node.material : [node.material]).forEach(m => materials.add(m));
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => m.dispose());
}

const daySky = new THREE.Color('#80bfd0'), rainSky = new THREE.Color('#849ca8'), nightSky = new THREE.Color('#132b47');
const dayHorizon = new THREE.Color('#e4dabc'), rainHorizon = new THREE.Color('#adbac1'), nightHorizon = new THREE.Color('#48566b');
const dryRoad = new THREE.Color('#d9dbe0'), wetRoad = new THREE.Color('#929fa8');

/** Original clay-style Three.js race view; all geometry is generated in world meters. */
export class RaceScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor('#9fc2bd');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9fc2bd');
    this.scene.fog = new THREE.FogExp2('#c7d8cb', .0016);
    this.camera = new THREE.PerspectiveCamera(57, 1, .06, 6000);
    this.sky = makeSky(); this.scene.add(this.sky.mesh);
    this.ambient = new THREE.HemisphereLight('#e5e9dd', '#637d51', 2.25);
    this.sun = new THREE.DirectionalLight('#fff2d6', 2.6);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: .5, far: 160 });
    this.sun.shadow.mapSize.set(512, 512);
    this.sun.shadow.normalBias = .022;
    this.sun.shadow.bias = -.00025;
    this.scene.add(this.ambient, this.sun, this.sun.target);
    this.world = null; this.models = new Map(); this.time = 0; this.mode = null;
    this.cameraTarget = new THREE.Vector3();
    this.desiredCamera = new THREE.Vector3(); this.desiredTarget = new THREE.Vector3();
    this.quality = null; this.frameMs = 16.7; this.slowFrames = 0; this.effectiveQuality = null;
    this.rain = makeRain(); this.scene.add(this.rain.mesh);
    this.resize();
  }
  load(sim) {
    if (!sim?.track || !sim?.cars?.length) throw new Error('RaceScene.load requires an initialized race simulation');
    if (this.world) { this.scene.remove(this.world); disposeObject(this.world); }
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.trackData = trackMeshes(sim.track, this.world);
    this.models.clear();
    for (const [index, car] of sim.cars.entries()) {
      const model = makeCar(car.vehicle, index);
      this.models.set(car.id, model); this.world.add(model);
    }
    this.mode = null; this.time = 0;
    this.render(sim, 0, 'chase', this.quality || 'auto');
  }
  resize() {
    const width = Math.max(1, this.canvas.clientWidth || this.canvas.width || 1);
    const height = Math.max(1, this.canvas.clientHeight || this.canvas.height || 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    return this;
  }
  setQuality(quality) {
    if (this.quality === quality) return;
    this.quality = quality;
    this.applyQuality(quality);
  }
  applyQuality(quality) {
    if (this.effectiveQuality === quality) return;
    this.effectiveQuality = quality;
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    const mobile = typeof innerWidth === 'number' && innerWidth < 760;
    const ratio = quality === 'high' ? Math.min(1.5, dpr) : 1;
    this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.enabled = quality === 'high';
    this.sun.castShadow = quality === 'high';
    this.resize();
  }
  updateWeather(sim) {
    const weather = sim.weather || {}, wetness = clamp(Number(weather.wetness) || 0, 0, 1);
    const rain = clamp(Number(weather.rain) || 0, 0, 1);
    const hour = Number(weather.timeOfDay);
    const night = Number.isFinite(hour) && (hour < 6 || hour > 19) ? .82 : 0;
    this.sky.uniforms.top.value.copy(daySky).lerp(rainSky, wetness).lerp(nightSky, night);
    this.sky.uniforms.horizon.value.copy(dayHorizon).lerp(rainHorizon, wetness).lerp(nightHorizon, night);
    this.scene.fog.color.copy(this.sky.uniforms.horizon.value);
    this.scene.fog.density = .00125 + rain * .0025 + night * .002;
    this.ambient.intensity = lerp(2.25, 1.5, wetness) * (1 - night * .78);
    this.sun.intensity = lerp(2.6, .65, wetness) * (1 - night * .85);
    if (this.trackData) {
      this.trackData.roadMat.roughness = lerp(.93, .43, wetness);
      this.trackData.roadMat.color.copy(dryRoad).lerp(wetRoad, wetness);
    }
    this.rain.update(this.time, rain, sim.player);
  }
  setCamera(sim, dt, mode) {
    const p = sim.player, model = this.models.get(p.id);
    const heading = p.heading || 0, fx = Math.sin(heading), fz = Math.cos(heading);
    const rx = Math.cos(heading), rz = -Math.sin(heading);
    const speed = Math.max(0, p.speed || 0);
    const h = model?.userData.height || 1.25;
    let fov = 58;
    const track = sim.track;
    const distanceOnTrack = Number.isFinite(p.trackDistance) ? p.trackDistance : Number(p.progress) || 0;
    const lookAhead = track.sample(distanceOnTrack + 18);
    const slope = clamp((lookAhead.y - p.y) / 18, -.23, .22);
    const desired = this.desiredCamera, target = this.desiredTarget;
    if (mode === 'cockpit') {
      desired.set(p.x - rx * .17 - fx * .08, p.y + h * 1.03, p.z - rz * .17 - fz * .08);
      target.set(p.x + fx * 25, desired.y + slope * 18, p.z + fz * 25); fov = 68;
    } else if (mode === 'hood') {
      desired.set(p.x + fx * .69, p.y + h * .98, p.z + fz * .69);
      target.set(p.x + fx * 35, desired.y + slope * 23, p.z + fz * 35); fov = 70;
    } else if (mode === 'tv') {
      const distance = (Math.floor((p.progress || 0) / 100) * 100 + 36) % track.length;
      const location = track.sample((distance + track.length) % track.length);
      const position = offsetPoint(location, location.width / 2 + 13.5, 4.2);
      desired.fromArray(position); target.set(p.x, p.y + .6, p.z); fov = 52;
    } else if (mode === 'showcase') {
      const angle = -1.07 + Math.sin(this.time * .26) * .28;
      const depth = 7.5;
      desired.set(p.x + (fx * Math.cos(angle) + rx * Math.sin(angle)) * depth, p.y + 3.2,
        p.z + (fz * Math.cos(angle) + rz * Math.sin(angle)) * depth);
      target.set(p.x + rx * .55, p.y + .65, p.z + rz * .55); fov = 46;
    } else {
      const rear = 7.8 + clamp(speed / 30, 0, 2.3);
      desired.set(p.x - fx * rear, p.y + 3.2 + clamp(speed / 40, 0, .65), p.z - fz * rear);
      target.set(p.x + fx * 12, p.y + 1.13 + slope * 6, p.z + fz * 12); fov = 60 + clamp(speed * .065, 0, 6);
    }
    const snap = this.mode !== mode || this.camera.position.distanceTo(desired) > 36
      || mode === 'cockpit' || mode === 'hood';
    const blend = snap ? 1 : 1 - Math.exp(-Math.max(.001, dt) * (mode === 'tv' ? 4 : 8));
    this.camera.position.lerp(desired, blend);
    this.cameraTarget.lerp(target, snap ? 1 : 1 - Math.exp(-Math.max(.001, dt) * 9));
    this.camera.lookAt(this.cameraTarget);
    this.camera.fov = lerp(this.camera.fov, fov, snap ? 1 : .1);
    this.camera.updateProjectionMatrix();
    this.mode = mode;
  }
  render(sim, dt = 1 / 60, cameraMode = 'chase', quality = 'auto') {
    if (!this.world || !sim?.player) return;
    this.setQuality(quality);
    dt = clamp(Number(dt) || 0, 0, .25);
    this.time += dt;
    if (dt > .0001) this.frameMs = lerp(this.frameMs, dt * 1000, .07);
    if (quality === 'auto') {
      this.slowFrames = this.frameMs > 24 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
      if (this.slowFrames > 18) this.applyQuality('low');
    }
    for (const car of sim.cars) {
      const model = this.models.get(car.id);
      if (!model) continue;
      const u = model.userData;
      model.position.set(car.x, car.y + .04, car.z);
      model.rotation.y = car.heading;
      const isPlayer = car.id === sim.player.id;
      u.upper.visible = !(isPlayer && (cameraMode === 'cockpit' || cameraMode === 'hood'));
      u.dash.visible = isPlayer && cameraMode === 'cockpit';
      for (const wheel of u.wheels) if (wheel.front) wheel.wheel.rotation.y = Number.isFinite(car.steerAngle) ? car.steerAngle : clamp(car.controls?.steer || 0, -1, 1) * .32;
      u.tailLamps.emissiveIntensity = car.controls?.brake > .25 ? 1.35 : .26;
      u.lamps.emissiveIntensity = sim.weather?.wetness > .45 ? .75 : .35;
    }
    this.setCamera(sim, dt, cameraMode);
    this.sky.mesh.position.copy(this.camera.position);
    const p = sim.player;
    this.sun.position.set(p.x - 26, p.y + 68, p.z + 24);
    this.sun.target.position.set(p.x, p.y, p.z);
    this.updateWeather(sim);
    this.renderer.render(this.scene, this.camera);
  }
  get stats() {
    const { render, memory } = this.renderer.info;
    return { fps: 1000 / this.frameMs, frameTime: this.frameMs, drawCalls: render.calls, triangles: render.triangles,
      geometries: memory.geometries, textures: memory.textures, pixelRatio: this.renderer.getPixelRatio() };
  }
  dispose() {
    disposeObject(this.scene); this.renderer.dispose(); this.models.clear();
  }
}
