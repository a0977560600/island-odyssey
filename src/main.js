import * as THREE from 'three';
import { createBase } from './scenes/base.js';
import { createPlayer, createNPC } from './characters/player.js';
import { createMohu } from './pets/mohu.js';
import { createJoystick } from './ui/joystick.js';
import { loadSave, storeSave, exportSave, importSave, addRecord, gainXp, SAVE_VERSION } from './core/save.js';

const $ = id => document.getElementById(id);
const save = loadSave();

// WebGL2 相容檢測
const testCanvas = document.createElement('canvas');
if (!testCanvas.getContext('webgl2')) {
  $('fatal').classList.remove('hidden');
  $('fatal').innerHTML = '<h2>這支手機的瀏覽器不支援 WebGL2</h2><p>請用較新的 Chrome 開啟學習島大冒險，或告訴爸爸媽媽幫忙更新瀏覽器。</p>';
  throw new Error('WebGL2 not supported');
}

const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true });
renderer.shadowMap.enabled = !save.settings.lowPerf;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd8f0);
scene.fog = new THREE.Fog(0x9fd8f0, 55, 130);
const camera = new THREE.PerspectiveCamera(52, 1, .1, 300);

scene.add(new THREE.HemisphereLight(0xcfefff, 0x7fae6a, 1.05));
const sun = new THREE.DirectionalLight(0xfff2d9, 2.1);
sun.position.set(18, 30, 12);
sun.castShadow = !save.settings.lowPerf;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
scene.add(sun);

const base = createBase();
scene.add(base.group);

const player = createPlayer({ gender: save.player.gender });
player.group.position.set(0, 0, 7);
scene.add(player.group);

const mohu = createMohu();
mohu.group.position.set(1.6, 0, 8.4);
scene.add(mohu.group);

const npc = createNPC();
npc.group.position.set(-3.4, 0, 3.4);
npc.group.rotation.y = .7;
scene.add(npc.group);

// ---------- HUD ----------
function refreshHud() {
  $('levelText').textContent = `Lv.${save.player.level} ${save.player.name}`;
  $('xpFill').style.width = `${save.player.xp / (save.player.level * 100) * 100}%`;
  $('coinText').textContent = `🪙 ${save.player.coins}　⭐ ${save.player.stars}`;
  $('btnLow').textContent = save.settings.lowPerf ? '🌿 低效能：開' : '🌿 低效能';
}
let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
function bubble(msg) { $('petBubble').textContent = msg; }
function persist() { storeSave(save); refreshHud(); }

// ---------- 面板 ----------
function openPanel(html) { $('panelContent').innerHTML = html; $('panel').classList.remove('hidden'); }
function closePanel() { $('panel').classList.add('hidden'); }
$('panelClose').onclick = closePanel;
$('panel').addEventListener('click', e => { if (e.target === $('panel')) closePanel(); });

const QUEST = {
  questions: [
    { q: '「蘋果」的「蘋」，注音是哪一個？', options: ['ㄆㄧㄥˊ', 'ㄆㄧㄣˊ', 'ㄅㄧㄥˊ'], answer: 0, hint: '想一想：平平安安的「平」，和「蘋」聲音很像喔。' },
    { q: '「學校」的「學」，注音是哪一個？', options: ['ㄒㄩㄝˊ', 'ㄒㄧㄠˋ', 'ㄕㄩㄝˊ'], answer: 0, hint: '跟「雪」聲音接近，但是聲調不一樣。' },
    { q: '哪一個詞語用字正確？', options: ['在見', '再見', '在建'], answer: 1, hint: '下次「再」見面，要用「再」喔。' },
  ],
  reward: { xp: 60, coins: 40, stars: 3, petIntimacy: 5 },
};

function startQuest() {
  if (save.quests.chinese01 === 'done') {
    openPanel(`<h2>👴 村長爺爺</h2><p>你已經完成注音小挑戰了，真厲害！下一座島的大門正在準備中，先陪墨狐在基地玩耍吧。</p>
      <button class="bigBtn" onclick="document.getElementById('panelClose').click()">好的</button>`);
    return;
  }
  save.quests.chinese01 = 'active'; persist();
  let idx = 0;
  const showQ = () => {
    const item = QUEST.questions[idx];
    openPanel(`<h2>📚 國語任務：注音小挑戰（${idx + 1}/${QUEST.questions.length}）</h2>
      <p><b>${item.q}</b></p><div id="opts"></div><p id="qHint"></p>`);
    const box = $('opts');
    item.options.forEach((opt, i) => {
      const b = document.createElement('button');
      b.className = 'opt'; b.textContent = opt;
      b.onclick = () => {
        if (i === item.answer) {
          b.classList.add('right'); bubble('墨狐：答對了！你好厲害！');
          setTimeout(() => { idx++; idx < QUEST.questions.length ? showQ() : finishQuest(); }, 650);
        } else {
          b.classList.add('wrong'); $('qHint').textContent = '💡 ' + item.hint;
          bubble('墨狐：沒關係，再想一想，我陪你！');
        }
      };
      box.appendChild(b);
    });
  };
  openPanel(`<h2>👴 村長爺爺</h2><p>小冒險者，國語島的文字森林需要你的幫忙！先完成注音小挑戰，證明你的力量吧。答錯沒關係，墨狐會給你提示。</p>
    <button class="bigBtn" id="qStart">開始挑戰</button>`);
  $('qStart').onclick = showQ;
}

function finishQuest() {
  const r = QUEST.reward;
  save.quests.chinese01 = 'done';
  save.player.coins += r.coins; save.player.stars += r.stars;
  save.pet.intimacy = Math.min(100, save.pet.intimacy + r.petIntimacy);
  const leveled = gainXp(save, r.xp);
  addRecord(save, `完成國語任務「注音小挑戰」，獲得 ${r.xp} 經驗、${r.coins} 金幣、${r.stars} 星星`);
  if (leveled) addRecord(save, `冒險等級提升到 Lv.${save.player.level}`);
  persist(); mohu.hop();
  bubble('墨狐：任務完成！我們變強了！');
  openPanel(`<h2>🎉 任務完成！</h2><p>獲得 <b>${r.xp} 經驗</b>、<b>${r.coins} 金幣</b>、<b>${r.stars} 星星</b>，墨狐親密度 +${r.petIntimacy}。${leveled ? `<br>⭐ 升級了！現在是 Lv.${save.player.level}` : ''}</p>
    <button class="bigBtn" onclick="document.getElementById('panelClose').click()">太棒了</button>`);
}

function petInteract() {
  mohu.hop();
  save.pet.intimacy = Math.min(100, save.pet.intimacy + 1);
  save.pet.mood = Math.min(100, save.pet.mood + 3);
  addRecord(save, '和墨狐玩耍，親密度 +1');
  persist();
  bubble(['墨狐：嘿嘿，好癢喔！', '墨狐：最喜歡跟你一起冒險了！', '墨狐：我們去接下一個任務吧！'][Math.floor(Math.random() * 3)]);
}

function showRecord() {
  const rows = save.records.length
    ? save.records.map(r => `<tr><td>${new Date(r.at).toLocaleString('zh-TW')}</td><td>${r.text}</td></tr>`).join('')
    : '<tr><td>還沒有紀錄，去冒險吧！</td></tr>';
  openPanel(`<h2>📖 成長紀錄</h2>
    <p>🧒 ${save.player.name}　Lv.${save.player.level}　經驗 ${save.player.xp}/${save.player.level * 100}<br>
    🪙 金幣 ${save.player.coins}　⭐ 星星 ${save.player.stars}<br>
    🦊 墨狐（三年級幼年型態）親密度 ${save.pet.intimacy}　心情 ${save.pet.mood}　飽食 ${save.pet.hunger}<br>
    📚 國語任務：${save.quests.chinese01 === 'done' ? '已完成' : '尚未完成'}</p>
    <table class="rec">${rows}</table>`);
}

function showSave() {
  openPanel(`<h2>💾 存檔管理</h2>
    <p>存檔版本 v${SAVE_VERSION}，會自動儲存在這支手機裡。換手機前請先匯出備份。</p>
    <button class="bigBtn" id="sExport">匯出 JSON 備份</button>
    <button class="bigBtn" id="sImport">匯入 JSON</button>
    <input type="file" id="sFile" accept="application/json" class="hidden" style="display:none">
    <p style="font-size:14px;color:#678">兒童個人資料只存在本機，不會公開上傳。</p>`);
  $('sExport').onclick = () => { exportSave(save); toast('備份檔已下載'); };
  $('sImport').onclick = () => $('sFile').click();
  $('sFile').onchange = async e => {
    if (!e.target.files[0]) return;
    try {
      const loaded = await importSave(e.target.files[0]);
      Object.assign(save, loaded); persist(); closePanel(); toast('存檔匯入成功！');
    } catch { toast('匯入失敗，檔案格式不正確'); }
  };
}

$('btnRecord').onclick = showRecord;
$('btnSave').onclick = showSave;
$('btnLow').onclick = () => {
  save.settings.lowPerf = !save.settings.lowPerf; persist();
  toast(save.settings.lowPerf ? '低效能模式開啟，重新整理後生效' : '低效能模式關閉，重新整理後生效');
};

// ---------- 輸入 ----------
const joy = createJoystick($('joystick'), $('stick'));
const keys = {};
addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

let camYaw = Math.PI, camPitch = .42, dragging = false, lastX = 0, lastY = 0, downAt = 0, downX = 0, downY = 0;
const canvas = $('game');
canvas.addEventListener('pointerdown', e => { dragging = true; lastX = downX = e.clientX; lastY = downY = e.clientY; downAt = performance.now(); });
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * .006;
  camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * .004, .12, 1.1);
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('pointerup', e => {
  dragging = false;
  if (performance.now() - downAt < 260 && Math.hypot(e.clientX - downX, e.clientY - downY) < 8) tapAt(e);
});

// 點擊墨狐 / NPC 互動（Raycaster）
const ray = new THREE.Raycaster();
function tapAt(e) {
  const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects([mohu.group, npc.group], true);
  if (!hits.length) return;
  let o = hits[0].object;
  while (o.parent && o !== mohu.group && o !== npc.group) o = o.parent;
  if (o === mohu.group) petInteract();
  else if (o === npc.group) startQuest();
}
$('btnInteract').onclick = () => {
  const dNpc = player.group.position.distanceTo(npc.group.position);
  const dPet = player.group.position.distanceTo(mohu.group.position);
  if (dNpc < 4.2) startQuest();
  else if (dPet < 4.2) petInteract();
  else toast('走近村長爺爺或墨狐再按互動喔');
};

// ---------- 主迴圈 ----------
function resize() {
  const pr = save.settings.lowPerf ? Math.min(devicePixelRatio, 1) : Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize(); refreshHud();

const clock = new THREE.Clock();
let fpsCount = 0, fpsTime = 0, petState = 'idle', saveTimer = 0;
const moveVec = new THREE.Vector3(), camTarget = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  const t = clock.elapsedTime;

  // 輸入方向（相對鏡頭）
  let ix = joy.x, iz = joy.y;
  if (keys['a'] || keys['arrowleft']) ix -= 1;
  if (keys['d'] || keys['arrowright']) ix += 1;
  if (keys['w'] || keys['arrowup']) iz -= 1;
  if (keys['s'] || keys['arrowdown']) iz += 1;
  const mag = Math.min(1, Math.hypot(ix, iz));
  const running = mag > .82 || keys['shift'];
  let state = 'idle';
  if (mag > .12) {
    const angle = Math.atan2(-ix, -iz) + camYaw;
    moveVec.set(Math.sin(angle), 0, Math.cos(angle));
    const speed = (running ? 7.2 : 3.8) * mag;
    player.group.position.addScaledVector(moveVec, speed * dt);
    // 島嶼邊界與碰撞
    const p = player.group.position;
    const dCenter = Math.hypot(p.x, p.z);
    if (dCenter > base.radius) { p.x *= base.radius / dCenter; p.z *= base.radius / dCenter; }
    for (const c of base.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d < c.r && d > .001) { p.x = c.x + dx / d * c.r; p.z = c.z + dz / d * c.r; }
    }
    const targetRot = Math.atan2(moveVec.x, moveVec.z);
    let diff = targetRot - player.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.group.rotation.y += diff * Math.min(1, dt * 12);
    state = running ? 'run' : 'walk';
  }
  player.setAnim(state, t);

  // 墨狐跟隨
  const follow = new THREE.Vector3(
    player.group.position.x - Math.sin(player.group.rotation.y) * 1.7 + Math.cos(player.group.rotation.y) * .8,
    0,
    player.group.position.z - Math.cos(player.group.rotation.y) * 1.7 - Math.sin(player.group.rotation.y) * .8);
  const toPet = follow.clone().sub(mohu.group.position); toPet.y = 0;
  const petDist = toPet.length();
  if (petDist > .35) {
    const sp = Math.min(petDist * 3.2, 8.5);
    mohu.group.position.addScaledVector(toPet.normalize(), sp * dt);
    mohu.group.rotation.y = Math.atan2(toPet.x, toPet.z);
    petState = 'move';
  } else petState = 'idle';
  mohu.setAnim(petState, t);

  npc.setAnim('idle', t);
  npc.mark.position.y = 2.35 + Math.sin(t * 3) * .14;
  npc.mark.rotation.y = t * 2.4;
  for (const a of base.animated) a.fn(t);

  // 第三人稱攝影機
  const dist = 10.5;
  camTarget.copy(player.group.position).add(new THREE.Vector3(0, 1.7, 0));
  const desired = new THREE.Vector3(
    camTarget.x - Math.sin(camYaw) * Math.cos(camPitch) * dist,
    camTarget.y + Math.sin(camPitch) * dist,
    camTarget.z - Math.cos(camYaw) * Math.cos(camPitch) * dist);
  camera.position.lerp(desired, Math.min(1, dt * 5));
  camera.lookAt(camTarget);

  // FPS 監測 + 自動存檔
  fpsCount++; fpsTime += dt;
  if (fpsTime >= .5) { $('fps').textContent = `FPS ${Math.round(fpsCount / fpsTime)}`; fpsCount = 0; fpsTime = 0; }
  saveTimer += dt;
  if (saveTimer > 10) { saveTimer = 0; storeSave(save); }

  renderer.render(scene, camera);
}
animate();

// PWA：加入主畫面（Service Worker 快取殼層）
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// 供自動化測試驗證移動邏輯
window.__odyssey = { player, mohu, save, startQuest, petInteract, THREE };
