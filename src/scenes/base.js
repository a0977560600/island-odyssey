import * as THREE from 'three';

// 星光冒險基地：浮島 + 小鎮 + 傳送門。回傳 { group, colliders, animated }
const mat = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: .03 });
function mesh(geo, c, x = 0, y = 0, z = 0, r) {
  const m = new THREE.Mesh(geo, mat(c, r)); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true; return m;
}

function house(x, z, wall, roof, ry = 0) {
  const h = new THREE.Group(); h.position.set(x, 0, z); h.rotation.y = ry;
  h.add(mesh(new THREE.BoxGeometry(3.2, 2.4, 3), wall, 0, 1.2, 0));
  const roofM = mesh(new THREE.ConeGeometry(2.9, 1.7, 4), roof, 0, 3.25, 0);
  roofM.rotation.y = Math.PI / 4; roofM.scale.z = .82; h.add(roofM);
  h.add(mesh(new THREE.BoxGeometry(.8, 1.4, .1), 0x8a5a33, 0, .7, 1.53));
  for (const s of [-1, 1]) {
    const win = mesh(new THREE.BoxGeometry(.65, .65, .08), 0xffe9a8, 1.05 * s, 1.5, 1.53, .3);
    win.material.emissive = new THREE.Color(0xffca66); win.material.emissiveIntensity = .55; h.add(win);
  }
  h.add(mesh(new THREE.CylinderGeometry(.22, .26, 1, 10), 0xb08968, 1.1, 3.4, -.6));
  return h;
}
function tree(x, z, s = 1, c = 0x3fae5a) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s);
  t.add(mesh(new THREE.CylinderGeometry(.16, .24, 1.1, 10), 0x8a5a33, 0, .55, 0, .95));
  t.add(mesh(new THREE.SphereGeometry(.95, 20, 16), c, 0, 1.75, 0));
  t.add(mesh(new THREE.SphereGeometry(.68, 18, 14), c, .55, 1.35, .25));
  t.add(mesh(new THREE.SphereGeometry(.6, 18, 14), c, -.55, 1.4, -.2));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    t.add(mesh(new THREE.SphereGeometry(.09, 10, 8), 0xff7a9c, Math.cos(a) * .85, 1.8 + Math.sin(i * 3) * .35, Math.sin(a) * .85));
  }
  return t;
}
function lamp(x, z) {
  const l = new THREE.Group(); l.position.set(x, 0, z);
  l.add(mesh(new THREE.CylinderGeometry(.06, .08, 2.2, 8), 0x35507a, 0, 1.1, 0));
  const bulb = mesh(new THREE.SphereGeometry(.24, 16, 12), 0xffe9a8, 0, 2.35, 0, .3);
  bulb.material.emissive = new THREE.Color(0xffca66); bulb.material.emissiveIntensity = 1.1; l.add(bulb);
  return l;
}

export function createBase() {
  const g = new THREE.Group();
  const colliders = []; // {x,z,r}
  const animated = [];

  // 海洋與浮島
  const sea = mesh(new THREE.CircleGeometry(90, 48), 0x3a9ad9, 0, -2.6, 0, .35);
  sea.rotation.x = -Math.PI / 2; sea.castShadow = false; g.add(sea);
  const island = mesh(new THREE.CylinderGeometry(17, 9, 4.5, 40), 0x8a6a4a, 0, -2.25, 0, .95);
  g.add(island);
  const grass = mesh(new THREE.CylinderGeometry(17, 16.6, .5, 40), 0x63c96f, 0, -.22, 0, .95);
  grass.castShadow = false; g.add(grass);
  // 廣場與小路
  const plaza = mesh(new THREE.CylinderGeometry(4.6, 4.6, .1, 32), 0xf3e5c3, 0, .05, 0, .9);
  plaza.castShadow = false; g.add(plaza);
  const path = mesh(new THREE.BoxGeometry(2.2, .08, 13), 0xeed9ae, 0, .04, 9.5, .9);
  path.castShadow = false; g.add(path);
  // 中央星光水晶
  const crystal = mesh(new THREE.OctahedronGeometry(1.05), 0x9be7ff, 0, 2.6, 0, .15);
  crystal.material.emissive = new THREE.Color(0x4db8e8); crystal.material.emissiveIntensity = .8;
  crystal.scale.y = 1.7; g.add(crystal); animated.push({ o: crystal, fn: t => { crystal.rotation.y = t * .6; crystal.position.y = 2.6 + Math.sin(t * 1.6) * .18; } });
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.5, 1, 8), 0xb8c9d9, 0, .5, 0));
  colliders.push({ x: 0, z: 0, r: 1.9 });

  // 房屋
  const houses = [
    [-8.5, -6, 0xfff3d6, 0xe2607a, .5], [8.5, -6, 0xdff3ff, 0x3a86ff, -.5],
    [-10.5, 2.5, 0xffe9f2, 0xff9f45, 1.2], [10.5, 2.5, 0xe6ffe0, 0x2e8b57, -1.2],
    [0, -12, 0xfff8e6, 0x7a5af8, 0],
  ];
  for (const [x, z, w, r, ry] of houses) { g.add(house(x, z, w, r, ry)); colliders.push({ x, z, r: 2.7 }); }
  // 樹木與花
  const treePos = [[-6, -11, 1.2], [6, -11, 1.1], [-13, -3, 1.3], [13, -3, 1.2], [-5, 8, 1], [5.5, 8.5, 1.15], [-12, 8, 1], [12.5, 8.5, 1.05], [-3.5, -8.5, .9, 0xff9ec4], [3.8, -8.8, .9, 0xff9ec4]];
  for (const [x, z, s, c] of treePos) { g.add(tree(x, z, s, c)); colliders.push({ x, z, r: .7 }); }
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, rad = 5.5 + Math.random() * 10.5;
    const f = mesh(new THREE.SphereGeometry(.11, 8, 8), [0xff7a9c, 0xffd94d, 0xffffff, 0xb28dff][i % 4], Math.cos(a) * rad, .16, Math.sin(a) * rad);
    f.castShadow = false; g.add(f);
  }
  for (const [x, z] of [[-3, 5.5], [3, 5.5], [-3, 11], [3, 11], [-7, -2], [7, -2]]) g.add(lamp(x, z));
  // 知識之門：發光拱門 + 巨型打開的書本造型（選科目前往冒險島）
  // 兩側書本柱：書脊 + 書頁
  for (const s of [-1, 1]) {
    const book = new THREE.Group(); book.position.set(2.9 * s, 0, 15.2); book.rotation.y = -.28 * s;
    book.add(mesh(new THREE.BoxGeometry(1.15, 3.6, .55), s < 0 ? 0xe2607a : 0x3a86ff, 0, 1.8, 0));
    book.add(mesh(new THREE.BoxGeometry(.92, 3.25, .62), 0xfff8e6, .1 * s, 1.8, 0));
    for (let i = 0; i < 5; i++) book.add(mesh(new THREE.BoxGeometry(.7, .07, .66), 0x9db8c9, .1 * s, .8 + i * .55, 0));
    g.add(book); colliders.push({ x: 2.9 * s, z: 15.2, r: 1 });
  }
  // 門頂打開的書：左右書頁 + 中央星光寶石
  for (const s of [-1, 1]) {
    const page = mesh(new THREE.BoxGeometry(2.3, .16, 1.5), 0xfff8e6, 1.08 * s, 4.95, 15.2, .6);
    page.rotation.z = .3 * s; g.add(page);
    const cover = mesh(new THREE.BoxGeometry(2.45, .12, 1.65), 0x7a5af8, 1.1 * s, 4.82, 15.2, .6);
    cover.rotation.z = .3 * s; g.add(cover);
  }
  const gateGem = mesh(new THREE.OctahedronGeometry(.5), 0xffd94d, 0, 5.6, 15.2, .15);
  gateGem.material.emissive = new THREE.Color(0xffb340); gateGem.material.emissiveIntensity = 1.3;
  g.add(gateGem);
  animated.push({ o: gateGem, fn: t => { gateGem.rotation.y = t * 1.6; gateGem.position.y = 5.6 + Math.sin(t * 2) * .16; } });
  // 寵物之家（左橘屋）與購物中心（右綠屋）屋頂招牌星
  for (const [x, z, c] of [[-10.5, 2.5, 0xff9f45], [10.5, 2.5, 0x58b368]]) {
    const sign = mesh(new THREE.OctahedronGeometry(.55), c, x, 5.1, z, .25);
    sign.material.emissive = new THREE.Color(c); sign.material.emissiveIntensity = .8;
    g.add(sign);
    animated.push({ o: sign, fn: t => { sign.rotation.y = t * 1.4; sign.position.y = 5.1 + Math.sin(t * 2.2 + x) * .15; } });
  }
  // 知識之門傳送環
  const portal = new THREE.Group(); portal.position.set(0, 0, 15.2);
  const ring = mesh(new THREE.TorusGeometry(1.9, .22, 14, 40), 0xffd94d, 0, 2.3, 0, .3);
  ring.material.emissive = new THREE.Color(0xffb340); ring.material.emissiveIntensity = .7;
  portal.add(ring);
  const disc = mesh(new THREE.CircleGeometry(1.72, 36), 0x9be7ff, 0, 2.3, -.05, .2);
  disc.material.transparent = true; disc.material.opacity = .55;
  disc.material.emissive = new THREE.Color(0x4db8e8); disc.material.emissiveIntensity = .9;
  portal.add(disc);
  for (const s of [-1, 1]) portal.add(mesh(new THREE.BoxGeometry(.5, 2.6, .5), 0xb8c9d9, 2.05 * s, 1.3, 0));
  g.add(portal);
  animated.push({ o: ring, fn: t => { ring.rotation.z = t * .5; disc.material.opacity = .45 + Math.sin(t * 2.4) * .14; } });
  // 雲朵與遠山
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    const a = i / 9 * Math.PI * 2, rad = 30 + (i % 3) * 9;
    c.position.set(Math.cos(a) * rad, 7 + (i % 4) * 2.2, Math.sin(a) * rad);
    for (let j = 0; j < 4; j++) {
      const s = mesh(new THREE.SphereGeometry(1.6 - j * .28, 16, 12), 0xffffff, j * 1.5 - 2.2, Math.sin(j * 2) * .35, 0, 1);
      s.castShadow = false; c.add(s);
    }
    g.add(c);
    animated.push({ o: c, fn: t => { c.position.x += Math.sin(t * .12 + i) * .004; } });
  }
  for (const [x, z, s] of [[-38, -30, 9], [40, -26, 11], [-30, 34, 8], [34, 36, 10]]) {
    const m = mesh(new THREE.ConeGeometry(s, s * 1.15, 7), 0x7fb8d9, x, s * .28, z, .95);
    m.castShadow = false; g.add(m);
  }
  return { group: g, colliders, animated, radius: 15.6 };
}
