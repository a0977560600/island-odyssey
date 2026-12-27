import * as THREE from 'three';

// 程序化 stylized 3D chibi 角色（部件骨骼式動畫）。
// 正式版將以 Blender 製作的 GLB 模型取代，介面保持相同：
// group + setAnim(state, t) + parts。
const mat = (c, r = .65) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: .05 });

function ball(r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat(c));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}
function capsule(r, len, c, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat(c));
  m.position.set(x, y, z); m.castShadow = true; return m;
}

export function createPlayer({ gender = 'girl' } = {}) {
  const g = new THREE.Group();
  const skin = 0xffd9b3, hairC = gender === 'girl' ? 0x6b3f2a : 0x2e2a4a;
  const topC = gender === 'girl' ? 0xff7a9c : 0x3a86ff, bottomC = gender === 'girl' ? 0xffd94d : 0x35507a;

  const body = new THREE.Group(); g.add(body);
  // 頭（大頭 chibi 比例）
  const head = ball(.42, skin, 0, 1.42, 0); body.add(head);
  // 眼睛與臉頰
  for (const s of [-1, 1]) {
    body.add(ball(.055, 0x222233, .15 * s, 1.46, .38, 1, 1.5, .5));
    body.add(ball(.02, 0xffffff, .17 * s, 1.5, .42));
    body.add(ball(.07, 0xffb3c1, .27 * s, 1.34, .33, 1, .6, .4));
  }
  body.add(ball(.035, 0xe2607a, 0, 1.32, .41, 1.4, .6, .5)); // 嘴
  // 頭髮（有厚度的髮塊）
  const hair = ball(.45, hairC, 0, 1.56, -.05, 1.02, .92, 1.02); body.add(hair);
  body.add(ball(.2, hairC, 0, 1.78, .18, 1.5, .55, .8)); // 瀏海
  if (gender === 'girl') {
    for (const s of [-1, 1]) { // 雙馬尾
      const tail = capsule(.11, .34, hairC, .46 * s, 1.34, -.08);
      tail.rotation.z = .35 * s; body.add(tail);
      body.add(ball(.09, 0xffd94d, .42 * s, 1.62, 0)); // 髮飾
    }
  } else {
    body.add(ball(.16, hairC, .12, 1.86, .1, 1, .7, 1)); // 呆毛
  }
  // 身體與衣物
  body.add(capsule(.3, .34, topC, 0, .86, 0));
  if (gender === 'girl') {
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(.42, .34, 24, 1, true), mat(bottomC));
    skirt.position.y = .58; skirt.castShadow = true; body.add(skirt);
  }
  // 背包
  const pack = new THREE.Mesh(new THREE.BoxGeometry(.42, .5, .24), mat(0xffb340));
  pack.position.set(0, .92, -.34); pack.castShadow = true; body.add(pack);
  body.add(ball(.1, 0xffd94d, 0, 1.14, -.47));
  // 手臂（肩膀為軸心）
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(.34 * s, 1.06, 0);
    pivot.add(capsule(.09, .3, topC, .05 * s, -.16, 0));
    pivot.add(ball(.09, skin, .07 * s, -.38, 0));
    pivot.rotation.z = .18 * s; body.add(pivot); arms.push(pivot);
  }
  // 腿（髖部為軸心）+ 鞋
  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(.15 * s, .56, 0);
    pivot.add(capsule(.1, .26, gender === 'girl' ? skin : bottomC, 0, -.2, 0));
    const shoe = ball(.13, 0xffffff, 0, -.46, .05, 1, .55, 1.5); pivot.add(shoe);
    body.add(pivot); legs.push(pivot);
  }

  function setAnim(state, t, speed = 0) {
    const run = state === 'run', walk = state === 'walk';
    const f = run ? 13 : 9, amp = run ? .95 : .6;
    if (walk || run) {
      const s = Math.sin(t * f);
      legs[0].rotation.x = s * amp; legs[1].rotation.x = -s * amp;
      arms[0].rotation.x = -s * amp * .85; arms[1].rotation.x = s * amp * .85;
      body.position.y = Math.abs(Math.cos(t * f)) * (run ? .09 : .05);
      body.rotation.x = run ? .14 : .05;
    } else { // idle 呼吸
      legs[0].rotation.x = legs[1].rotation.x = 0;
      arms[0].rotation.x = Math.sin(t * 2) * .07;
      arms[1].rotation.x = -Math.sin(t * 2) * .07;
      body.position.y = Math.sin(t * 2.2) * .025;
      body.rotation.x = 0;
    }
  }
  return { group: g, body, setAnim };
}

export function createNPC() {
  // 村長爺爺：白鬍子 + 斗笠 + 拐杖
  const p = createPlayer({ gender: 'boy' });
  p.group.traverse(o => { if (o.isMesh && o.material.color.getHex() === 0x3a86ff) o.material = mat(0x2e8b57); });
  const beard = ball(.3, 0xf5f5f5, 0, 1.18, .22, 1, 1.25, .8); p.body.add(beard);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(.62, .3, 24), mat(0xe8c97a, .9));
  hat.position.y = 1.86; hat.castShadow = true; p.body.add(hat);
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.5, 10), mat(0x8a5a33, .9));
  staff.position.set(.52, .75, .12); staff.castShadow = true; p.group.add(staff);
  p.group.add(ball(.09, 0xffd94d, .52, 1.55, .12));
  const mark = ball(.13, 0xffd94d, 0, 2.35, 0); p.group.add(mark); // 任務驚嘆號光球
  p.mark = mark;
  return p;
}
