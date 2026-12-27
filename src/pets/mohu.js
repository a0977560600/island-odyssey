import * as THREE from 'three';

// 墨狐（國語夥伴）程序化 3D 模型：白狐 + 墨色耳尖 + 毛筆尾巴 + 書卷。
// 正式版以 Blender GLB 四階段模型取代，介面保持 group + setAnim。
const mat = (c, r = .7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: .04 });
function ball(r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat(c));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}

export function createMohu() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const white = 0xfffaf2, ink = 0x2b2b3a, gold = 0xd9a441;
  body.add(ball(.34, white, 0, .42, 0, 1, .9, 1.25)); // 身體
  const head = ball(.34, white, 0, .78, .34); body.add(head);
  body.add(ball(.16, white, 0, .66, .62, 1, .75, 1)); // 口鼻
  body.add(ball(.05, ink, 0, .72, .76)); // 鼻子
  for (const s of [-1, 1]) {
    body.add(ball(.05, 0x222233, .14 * s, .84, .62, 1, 1.4, .5)); // 眼
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.15, .42, 14), mat(white));
    ear.position.set(.2 * s, 1.14, .28); ear.rotation.z = -.18 * s; ear.castShadow = true; body.add(ear);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.08, .2, 12), mat(ink));
    tip.position.set(.24 * s, 1.32, .28); tip.rotation.z = -.18 * s; body.add(tip);
    body.add(ball(.07, 0xffb3c1, .26 * s, .7, .58, 1, .6, .4)); // 腮紅
  }
  body.add(ball(.07, ink, 0, 1.04, .58, 1, 1.2, .5)); // 額頭墨滴
  // 毛筆尾巴
  const tail = new THREE.Group(); tail.position.set(0, .5, -.4); body.add(tail);
  tail.add(ball(.24, white, 0, .12, -.22, 1, 1, 1.5));
  const brush = new THREE.Mesh(new THREE.ConeGeometry(.15, .5, 16), mat(ink));
  brush.position.set(0, .3, -.62); brush.rotation.x = -1.9; brush.castShadow = true; tail.add(brush);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 10, 20), mat(gold, .35));
  ring.position.set(0, .2, -.48); ring.rotation.x = .5; tail.add(ring);
  // 小書卷背飾
  const scroll = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .5, 14), mat(0xf3e5c3, .85));
  scroll.position.set(.3, .72, -.1); scroll.rotation.z = .5; scroll.castShadow = true; body.add(scroll);
  // 腿
  const legs = [];
  for (const [x, z] of [[-.18, .28], [.18, .28], [-.18, -.3], [.18, -.3]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, .3, z);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .16, 5, 12), mat(white));
    leg.position.y = -.14; leg.castShadow = true; pivot.add(leg);
    pivot.add(ball(.09, ink, 0, -.3, .03, 1, .6, 1.3));
    body.add(pivot); legs.push(pivot);
  }

  let hopT = -1;
  function setAnim(state, t) {
    if (state === 'move') {
      const s = Math.sin(t * 14);
      legs[0].rotation.x = legs[3].rotation.x = s * .7;
      legs[1].rotation.x = legs[2].rotation.x = -s * .7;
      body.position.y = Math.abs(Math.sin(t * 14)) * .07;
      tail.rotation.y = Math.sin(t * 6) * .35;
    } else {
      legs.forEach(l => l.rotation.x = 0);
      body.position.y = Math.sin(t * 2.4) * .02;
      tail.rotation.y = Math.sin(t * 2.6) * .22;
    }
    if (hopT >= 0) { // 互動跳躍
      hopT += .045;
      body.position.y += Math.sin(Math.min(hopT, 1) * Math.PI) * .45;
      body.rotation.y = hopT * Math.PI * 2;
      if (hopT >= 1) { hopT = -1; body.rotation.y = 0; }
    }
  }
  return { group: g, body, setAnim, hop: () => { if (hopT < 0) hopT = 0; } };
}
