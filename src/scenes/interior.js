import * as THREE from 'three';

// 星光冒險基地室內：溫暖房間（床、桌椅、獎盃架、作品牆、寵物休息區、衣櫃）。
// 場景放在村莊遠處 (0,0,80)，進出基地時切換顯示與玩家位置。
export const INTERIOR_ORIGIN = new THREE.Vector3(0, 0, 80);

const mat = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: .03 });
function mesh(geo, c, x = 0, y = 0, z = 0, r) {
  const m = new THREE.Mesh(geo, mat(c, r)); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true; return m;
}
function box(w, h, d, c, x, y, z, r) { return mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, r); }
function ball(rad, c, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = mesh(new THREE.SphereGeometry(rad, 20, 16), c, x, y, z);
  m.scale.set(sx, sy, sz); return m;
}

export function createInterior() {
  const g = new THREE.Group();
  g.position.copy(INTERIOR_ORIGIN);
  const colliders = []; // 本地座標 {x,z,r}，main 換算世界座標
  const animated = [];
  const points = []; // 互動點（本地座標）
  const addPoint = (id, label, icon, x, z) => points.push({ id, label, icon, x, z });

  // 溫暖燈光（室內不靠太陽陰影）
  const warm = new THREE.PointLight(0xffd9a0, 55, 30, 1.6);
  warm.position.set(0, 4.6, 1); g.add(warm);
  const fill = new THREE.PointLight(0xfff2d9, 22, 24, 1.8);
  fill.position.set(-4, 3.6, -2); g.add(fill);

  // 地板（木紋色 + 中央地毯）
  const floor = box(14, .24, 12, 0xc98d5a, 0, -.12, 0, .9); floor.castShadow = false; g.add(floor);
  for (let i = -3; i <= 3; i++) {
    const plank = box(14, .03, .08, 0xb57a48, 0, .015, i * 1.7, .95);
    plank.castShadow = false; g.add(plank);
  }
  const rug = mesh(new THREE.CylinderGeometry(2.7, 2.7, .07, 36), 0xff9ec4, 0, .04, 1.2, .95);
  rug.castShadow = false; g.add(rug);
  const rugInner = mesh(new THREE.CylinderGeometry(1.9, 1.9, .09, 36), 0xfff3d6, 0, .05, 1.2, .95);
  rugInner.castShadow = false; g.add(rugInner);

  // 牆面：後牆 + 左右牆，前方開放讓鏡頭看進來
  const wallC = 0xffe9d6;
  const back = box(14, 5.6, .35, wallC, 0, 2.8, -6); back.castShadow = false; g.add(back);
  for (const s of [-1, 1]) {
    const side = box(.35, 5.6, 12, 0xffdfc4, 7 * s, 2.8, 0); side.castShadow = false; g.add(side);
    // 牆裙
    g.add(box(.4, 1, 12, 0xe8b07d, 7 * s, .5, 0));
  }
  g.add(box(14, 1, .4, 0xe8b07d, 0, .5, -6));
  // 後牆窗戶（夜空星星）
  const winFrame = box(3.2, 2.4, .16, 0x8a5a33, 0, 3.5, -5.78); g.add(winFrame);
  const winGlass = box(2.85, 2.05, .1, 0x2e4a7a, 0, 3.5, -5.74, .25);
  winGlass.material.emissive = new THREE.Color(0x1d3a66); winGlass.material.emissiveIntensity = .8; g.add(winGlass);
  g.add(box(.12, 2.05, .12, 0x8a5a33, 0, 3.5, -5.7));
  g.add(box(2.85, .12, .12, 0x8a5a33, 0, 3.5, -5.7));
  for (let i = 0; i < 14; i++) {
    const star = ball(.045, 0xfff6c9, -1.3 + (i % 7) * .43, 2.75 + Math.floor(i / 7) * 1.1 + (i % 3) * .22, -5.66);
    star.material.emissive = new THREE.Color(0xffd94d); star.material.emissiveIntensity = 1.4;
    star.castShadow = false; g.add(star);
  }
  const moon = ball(.34, 0xfff3b0, .95, 4.05, -5.66, 1, 1, .35);
  moon.material.emissive = new THREE.Color(0xffd94d); moon.material.emissiveIntensity = .9; g.add(moon);
  // 吊燈
  g.add(mesh(new THREE.CylinderGeometry(.035, .035, 1.1, 8), 0x8a5a33, 0, 5.2, 1));
  const shade = mesh(new THREE.ConeGeometry(.85, .7, 24, 1, true), 0xffb340, 0, 4.55, 1, .6);
  shade.material.side = THREE.DoubleSide; g.add(shade);
  const bulb = ball(.22, 0xffe9a8, 0, 4.35, 1);
  bulb.material.emissive = new THREE.Color(0xffca66); bulb.material.emissiveIntensity = 1.6; g.add(bulb);
  animated.push({ fn: t => { bulb.material.emissiveIntensity = 1.45 + Math.sin(t * 2.6) * .18; } });

  // ---- 床（左後）互動：休息 ----
  const bed = new THREE.Group(); bed.position.set(-4.9, 0, -3.9); g.add(bed);
  bed.add(box(2.6, .55, 3.6, 0x8a5a33, 0, .42, 0));
  bed.add(box(2.4, .42, 3.4, 0xffffff, 0, .82, 0));
  bed.add(box(2.45, .3, 2.2, 0x7ec8e3, 0, .95, .55)); // 被子
  bed.add(box(1.5, .28, .8, 0xfff8e6, 0, 1.05, -1.25)); // 枕頭
  bed.add(box(2.6, 1.5, .22, 0xa06a3a, 0, 1.05, -1.85)); // 床頭板
  bed.add(ball(.3, 0xffd94d, -.7, 1.25, -1.1)); // 星星抱枕
  colliders.push({ x: -4.9, z: -3.9, r: 2.0 });
  addPoint('bed', '休息一下', '🛏️', -4.9, -1.2);

  // ---- 衣櫃（右後）互動：換裝 ----
  const wardrobe = new THREE.Group(); wardrobe.position.set(5.1, 0, -4.6); g.add(wardrobe);
  wardrobe.add(box(2.6, 3.9, 1.1, 0xb57a48, 0, 1.95, 0));
  for (const s of [-1, 1]) {
    wardrobe.add(box(1.14, 3.4, .12, 0xc98d5a, .62 * s, 1.95, .58));
    wardrobe.add(ball(.09, 0xffd94d, .14 * s, 1.95, .68));
  }
  wardrobe.add(box(2.8, .28, 1.3, 0x8a5a33, 0, 4.02, 0));
  // 櫃門上的衣服圖案
  wardrobe.add(ball(.3, 0xff7a9c, -.62, 2.9, .66, 1, 1.15, .3));
  wardrobe.add(ball(.3, 0x3a86ff, .62, 2.9, .66, 1, 1.15, .3));
  colliders.push({ x: 5.1, z: -4.6, r: 1.75 });
  addPoint('wardrobe', '衣櫃換裝', '👗', 5.1, -2.4);

  // ---- 獎盃架（後牆左）互動：成就 ----
  const shelf = new THREE.Group(); shelf.position.set(-2.2, 0, -5.55); g.add(shelf);
  for (let i = 0; i < 3; i++) shelf.add(box(2.4, .14, .62, 0x8a5a33, 0, 1.5 + i * 1.05, 0));
  const cupColors = [0xffd94d, 0xd9d9e3, 0xe8a15a, 0xffd94d, 0x9be7ff, 0xff9ec4];
  cupColors.forEach((c, i) => {
    const row = Math.floor(i / 3), col = i % 3;
    const cup = new THREE.Group(); cup.position.set(-.75 + col * .75, 1.57 + row * 1.05, 0);
    const bowl = mesh(new THREE.CylinderGeometry(.24, .13, .34, 16), c, 0, .32, 0, .3);
    bowl.material.metalness = .55; cup.add(bowl);
    cup.add(mesh(new THREE.CylinderGeometry(.05, .05, .2, 10), c, 0, .08, 0, .3));
    cup.add(box(.3, .08, .3, 0x8a5a33, 0, 0, 0));
    shelf.add(cup);
  });
  colliders.push({ x: -2.2, z: -5.55, r: 1.1 });
  addPoint('trophy', '獎盃架', '🏆', -2.2, -3.9);

  // ---- 作品牆（後牆右）互動：任務紀錄 ----
  const artWall = new THREE.Group(); artWall.position.set(2.3, 0, -5.8); g.add(artWall);
  const artColors = [0xff9ec4, 0x9be7ff, 0xa8e6a1, 0xffd94d];
  artColors.forEach((c, i) => {
    const x = (i % 2) * 1.35 - .68, y = 3.35 - Math.floor(i / 2) * 1.45;
    artWall.add(box(1.2, 1.25, .1, 0x8a5a33, x, y, 0));
    artWall.add(box(1.02, 1.07, .12, 0xfffdf4, x, y, .02));
    artWall.add(ball(.3, c, x, y + .12, .1, 1, 1, .3));
    artWall.add(box(.7, .12, .06, c, x, y - .38, .1));
  });
  addPoint('artwork', '作品牆', '🖼️', 2.3, -4.1);

  // ---- 桌椅（左前）----
  const table = new THREE.Group(); table.position.set(-4.4, 0, 2.6); g.add(table);
  const top = mesh(new THREE.CylinderGeometry(1.25, 1.25, .16, 28), 0xa06a3a, 0, 1.02, 0); table.add(top);
  table.add(mesh(new THREE.CylinderGeometry(.14, .2, 1, 12), 0x8a5a33, 0, .5, 0));
  table.add(box(.62, .1, .45, 0xe2607a, -.35, 1.16, .2)); // 書
  table.add(box(.55, .09, .4, 0x3a86ff, -.32, 1.25, .18));
  const teapot = ball(.26, 0x9be7ff, .45, 1.3, -.25); table.add(teapot);
  for (const [x, z, ry] of [[-1.7, 0, Math.PI / 2], [1.7, .4, -Math.PI / 2], [0, 1.75, Math.PI]]) {
    const chair = new THREE.Group(); chair.position.set(x, 0, z); chair.rotation.y = ry;
    chair.add(box(.72, .14, .72, 0xe8b07d, 0, .58, 0));
    chair.add(box(.72, .95, .14, 0xe8b07d, 0, 1.1, -.34));
    for (const [lx, lz] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]])
      chair.add(mesh(new THREE.CylinderGeometry(.05, .05, .58, 8), 0x8a5a33, lx, .29, lz));
    table.add(chair);
  }
  colliders.push({ x: -4.4, z: 2.6, r: 1.65 });

  // ---- 寵物休息區（右前）互動：餵墨狐 / 摸摸 ----
  const petZone = new THREE.Group(); petZone.position.set(4.6, 0, 2.9); g.add(petZone);
  const cushion = mesh(new THREE.CylinderGeometry(1.35, 1.5, .38, 28), 0xb28dff, 0, .2, 0, .95);
  petZone.add(cushion);
  petZone.add(mesh(new THREE.CylinderGeometry(1.0, 1.15, .3, 28), 0xd9c8ff, 0, .42, 0, .95));
  // 食碗
  const bowl2 = mesh(new THREE.CylinderGeometry(.46, .3, .3, 20), 0xe2607a, -1.75, .16, .7); petZone.add(bowl2);
  petZone.add(ball(.3, 0xb57a48, -1.75, .34, .7, 1, .45, 1));
  // 小玩具球
  petZone.add(ball(.3, 0xff7a9c, 1.5, .3, 1.1));
  petZone.add(ball(.22, 0xffd94d, 1.95, .22, .45));
  colliders.push({ x: 4.6, z: 2.9, r: 1.45 });
  addPoint('pet', '陪墨狐', '🦊', 3.1, 2.9);

  // 盆栽與書架小物
  for (const [x, z] of [[-6.3, -5.2], [6.3, .6]]) {
    g.add(mesh(new THREE.CylinderGeometry(.42, .32, .65, 16), 0xe2607a, x, .33, z));
    g.add(ball(.62, 0x3fae5a, x, 1.25, z));
    g.add(ball(.45, 0x58c96f, x + .35, .95, z + .2));
    colliders.push({ x, z, r: .75 });
  }
  // 門口地墊（出門位置提示）
  const mat2 = box(2.2, .08, 1.3, 0x58b368, 0, .05, 5.15, .95); mat2.castShadow = false; g.add(mat2);
  const doorStar = ball(.2, 0xffd94d, 0, .18, 5.15, 1, .5, 1);
  doorStar.material.emissive = new THREE.Color(0xffb340); doorStar.material.emissiveIntensity = .9; g.add(doorStar);
  animated.push({ fn: t => { doorStar.position.y = .18 + Math.sin(t * 3) * .05; } });

  return {
    group: g, colliders, animated, points,
    bounds: { minX: -6.3, maxX: 6.3, minZ: -5.2, maxZ: 5.5 },
    entrance: new THREE.Vector3(0, 0, 4.3),
  };
}
