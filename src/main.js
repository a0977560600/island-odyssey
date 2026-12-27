import * as THREE from 'three';
import { createBase } from './scenes/base.js';
import { createInterior, INTERIOR_ORIGIN } from './scenes/interior.js';
import { createPlayer, createNPC } from './characters/player.js';
import { createMohu } from './pets/mohu.js';
import { createJoystick } from './ui/joystick.js';
import { loadSave, storeSave, exportSave, importSave, addRecord, gainXp, SAVE_VERSION } from './core/save.js';

const $ = id => document.getElementById(id);
const save = loadSave();
const params = new URLSearchParams(window.location.search);
const AUTOTEST = params.get('autotest') === '1';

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

// 星光冒險基地小屋（村莊藍屋頂小屋）門口位置
const BASE_DOOR = new THREE.Vector3(6.9, 0, -3.0);
const doorRing = new THREE.Mesh(new THREE.TorusGeometry(.85, .09, 10, 32),
  new THREE.MeshStandardMaterial({ color: 0x58b368, emissive: 0x35b558, emissiveIntensity: .9 }));
doorRing.rotation.x = Math.PI / 2; doorRing.position.set(BASE_DOOR.x, .16, BASE_DOOR.z);
scene.add(doorRing);
const doorStar = new THREE.Mesh(new THREE.OctahedronGeometry(.3),
  new THREE.MeshStandardMaterial({ color: 0xffd94d, emissive: 0xffb340, emissiveIntensity: 1.1 }));
doorStar.position.set(7.8, 3.6, -4.7); scene.add(doorStar);

// 村莊房子功能點：寵物之家（左橘屋）/ 購物中心（右綠屋）/ 知識之門（南邊書本拱門）
const FACILITIES = {
  petHome: { id: 'petHome', name: '寵物之家', icon: '🦊', point: new THREE.Vector3(-8.3, 0, 3.6), tagPos: new THREE.Vector3(-10.5, 0, 2.5), color: 0xff9f45 },
  shop: { id: 'shop', name: '購物中心', icon: '🛒', point: new THREE.Vector3(8.3, 0, 3.6), tagPos: new THREE.Vector3(10.5, 0, 2.5), color: 0x58b368 },
  gate: { id: 'gate', name: '知識之門', icon: '📖', point: new THREE.Vector3(0, 0, 12.9), tagPos: new THREE.Vector3(0, 0, 15.2), color: 0x7a5af8 },
};
const facilityRings = [];
for (const fac of Object.values(FACILITIES)) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.85, .09, 10, 32),
    new THREE.MeshStandardMaterial({ color: fac.color, emissive: fac.color, emissiveIntensity: .9 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(fac.point.x, .16, fac.point.z);
  scene.add(ring); facilityRings.push(ring);
}
let currentIsland = null; // 知識之門前往的科目島（null=村莊）

const interior = createInterior();
interior.group.visible = false;
scene.add(interior.group);
let location = 'village'; // village | base
let villageReturn = null; // 進基地前的村莊位置，出門時回到原位置
let interactLabel = '';

const player = createPlayer({ gender: save.player.gender });
player.setOutfit(save.player.outfit || 'pink');
player.group.position.set(-2.4, 0, 8.6);
player.group.rotation.y = .25;
scene.add(player.group);

const mohu = createMohu();
mohu.group.position.set(-.9, 0, 9.4);
scene.add(mohu.group);

const npc = createNPC();
npc.group.position.set(-3.4, 0, 3.4);
npc.group.rotation.y = .7;
scene.add(npc.group);

// 回合制挑戰小怪（程序化原創模型，戰鬥時出現）
const monster = new THREE.Group();
{
  const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.62, 20, 16), m(0x8a6fe8));
  body.position.y = .75; body.scale.y = 1.1; body.castShadow = true; monster.add(body);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), m(0xffffff));
    eye.position.set(.24 * s, .95, .55); monster.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), m(0x222244));
    pupil.position.set(.24 * s, .95, .65); monster.add(pupil);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.14, .5, 10), m(0xffd94d));
    horn.position.set(.34 * s, 1.55, 0); horn.rotation.z = -.3 * s; monster.add(horn);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), m(0x6a4fd0));
    foot.position.set(.3 * s, .14, .25); monster.add(foot);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.16, .045, 8, 16, Math.PI), m(0x442266));
  mouth.position.set(0, .62, .58); mouth.rotation.z = Math.PI; monster.add(mouth);
}
monster.position.set(-5.6, 0, 1.6);
monster.visible = false;
scene.add(monster);

// 技能光球
const skillBall = new THREE.Mesh(new THREE.SphereGeometry(.22, 14, 12),
  new THREE.MeshStandardMaterial({ color: 0xffd94d, emissive: 0xffb340, emissiveIntensity: 1.6 }));
skillBall.visible = false;
scene.add(skillBall);
let skillAnim = null;

// ---------- 科目與任務資料（主科優先，生活輔助） ----------
const SUBJECTS = [
  { id: 'chinese', quest: 'chinese01', name: '國語', island: '故事森林・魔法圖書城', icon: '📚', pet: '墨狐', color: '#ffe3ec', main: true,
    title: '注音小挑戰', reward: { xp: 60, coins: 40, stars: 3, food: 2 },
    questions: [
      { q: '「蘋果」的「蘋」，注音是哪一個？', options: ['ㄆㄧㄥˊ', 'ㄆㄧㄣˊ', 'ㄅㄧㄥˊ'], answer: 0, hint: '想一想：平平安安的「平」，和「蘋」聲音很像喔。' },
      { q: '「學校」的「學」，注音是哪一個？', options: ['ㄒㄩㄝˊ', 'ㄒㄧㄠˋ', 'ㄕㄩㄝˊ'], answer: 0, hint: '跟「雪」聲音接近，但是聲調不一樣。' },
      { q: '哪一個詞語用字正確？', options: ['在見', '再見', '在建'], answer: 1, hint: '下次「再」見面，要用「再」喔。' },
    ] },
  { id: 'math', quest: 'math01', name: '數學', island: '齒輪王國・數字工廠', icon: '🔢', pet: '齒輪兔', color: '#d9f0ff', main: true,
    title: '數字小挑戰', reward: { xp: 50, coins: 35, stars: 2, food: 2 },
    questions: [
      { q: '25 + 17 = ？', options: ['32', '42', '52'], answer: 1, hint: '先算 25 + 10 = 35，再加 7。' },
      { q: '6 × 4 = ？', options: ['20', '24', '28'], answer: 1, hint: '6 連加 4 次：6、12、18、24。' },
      { q: '哪一個數字最大？', options: ['909', '990', '900'], answer: 1, hint: '先比百位，再比十位。' },
    ] },
  { id: 'english', quest: 'english01', name: '英語', island: '天空群島・音樂塔', icon: '🎵', pet: '音羽鳥', color: '#fff3c9', main: true,
    title: '單字小挑戰', reward: { xp: 50, coins: 35, stars: 2, food: 2 },
    questions: [
      { q: '哪一個單字是「蘋果」的意思？', options: ['apple', 'banana', 'cat'], answer: 0, hint: 'a 開頭，紅紅圓圓的水果。' },
      { q: '哪一個單字是「狗」的意思？', options: ['fish', 'dog', 'bird'], answer: 1, hint: '汪汪叫的動物，d 開頭。' },
      { q: '「謝謝」用英語怎麼說？', options: ['Hello', 'Goodbye', 'Thank you'], answer: 2, hint: '別人幫忙時說的禮貌話。' },
    ] },
  { id: 'nature', quest: 'nature01', name: '自然', island: '生命森林・生態秘境', icon: '🌿', pet: '花芽鹿', color: '#dcf7dc', main: true,
    title: '自然小挑戰', reward: { xp: 45, coins: 30, stars: 2, food: 2 },
    questions: [
      { q: '植物長大最需要什麼？', options: ['陽光和水', '糖果', '電視'], answer: 0, hint: '想一想花草在窗邊的樣子。' },
      { q: '磁鐵可以吸住哪一個？', options: ['木頭', '鐵釘', '橡皮擦'], answer: 1, hint: '磁鐵喜歡鐵做的東西。' },
      { q: '蝴蝶小時候是什麼？', options: ['毛毛蟲', '小鳥', '蝌蚪'], answer: 0, hint: '牠會先結蛹，再變成蝴蝶。' },
    ] },
  { id: 'social', quest: 'social01', name: '社會', island: '歷史遺跡・地理探索', icon: '🗺️', pet: '地圖龜', color: '#ffe9d6', main: true,
    title: '家鄉小挑戰', reward: { xp: 45, coins: 30, stars: 2, food: 2 },
    questions: [
      { q: '地圖上「上」通常是哪一個方向？', options: ['北方', '南方', '東方'], answer: 0, hint: '記住口訣：上北下南。' },
      { q: '過馬路時應該看什麼燈？', options: ['行人綠燈', '紅燈', '隨便走'], answer: 0, hint: '綠色小人走路時才可以過。' },
      { q: '圖書館裡應該怎麼樣？', options: ['大聲唱歌', '安靜看書', '跑來跑去'], answer: 1, hint: '不吵到別人看書喔。' },
    ] },
  { id: 'life', quest: 'life01', name: '生活', island: '溫暖小鎮・情緒花園', icon: '☀️', pet: '陽心犬', color: '#f3e8ff', main: false,
    title: '生活小挑戰', reward: { xp: 40, coins: 25, stars: 2, food: 3 },
    questions: [
      { q: '吃飯前要先做什麼？', options: ['洗手', '玩手機', '睡覺'], answer: 0, hint: '把手上的細菌洗掉。' },
      { q: '朋友難過時，你可以怎麼做？', options: ['笑他', '陪他說說話', '不理他'], answer: 1, hint: '溫柔陪伴最有力量。' },
      { q: '哪一個是健康的食物？', options: ['蔬菜', '糖果', '汽水'], answer: 0, hint: '綠綠的，幫助身體長大。' },
    ] },
];
const subjectById = id => SUBJECTS.find(s => s.id === id);
const questState = s => save.quests[s.quest] || 'available';
const progressOf = s => questState(s) === 'done' ? 100 : questState(s) === 'active' ? 50 : 0;
function todaySubject() {
  return SUBJECTS.find(s => s.main && questState(s) !== 'done')
    || SUBJECTS.find(s => questState(s) !== 'done') || SUBJECTS[0];
}

// ---------- 年級進度 ----------
const GRADE_NAMES = { 3: '三年級', 4: '四年級', 5: '五年級', 6: '六年級' };
const PET_STAGES = ['初始型態', '進化一階', '進化二階', '完全體'];
const gradeOf = () => Math.min(6, Math.max(3, Math.round(Number(save.player.grade)) || 3));
const gradeName = () => GRADE_NAMES[gradeOf()];
// 年級總進度：六科完成百分比平均（目前題庫為三年級內容）
const gradeProgress = () => Math.round(SUBJECTS.reduce((a, s) => a + progressOf(s), 0) / SUBJECTS.length);
const mainDoneCount = () => SUBJECTS.filter(s => s.main && questState(s) === 'done').length;
const MAIN_TOTAL = SUBJECTS.filter(s => s.main).length;

// ---------- 知識點能力掌握（三年級主要主題；題庫每科目前 3 題，擴充中） ----------
// topics: 該科三年級主要主題；questionTopics: 現有每題對應主題（依題目順序）
const KNOWLEDGE = {
  chinese: { topics: ['注音辨讀', '詞語用字', '部首筆順', '造句標點', '閱讀重點', '短文寫作'],
    questionTopics: ['注音辨讀', '注音辨讀', '詞語用字'] },
  math: { topics: ['加減計算', '乘法', '數的大小比較', '除法與餘數', '分數與小數', '時間與測量'],
    questionTopics: ['加減計算', '乘法', '數的大小比較'] },
  english: { topics: ['生活單字', '禮貌用語', '字母拼讀', '簡單句型', '聽說對話'],
    questionTopics: ['生活單字', '生活單字', '禮貌用語'] },
  nature: { topics: ['植物生長', '磁鐵', '動物成長', '天氣觀察', '空氣與水'],
    questionTopics: ['植物生長', '磁鐵', '動物成長'] },
  social: { topics: ['地圖方位', '交通安全', '公共場所禮儀', '家鄉與社區', '規則與責任'],
    questionTopics: ['地圖方位', '交通安全', '公共場所禮儀'] },
  life: { topics: ['健康習慣', '情緒與人際', '飲食營養', '安全自理'],
    questionTopics: ['健康習慣', '情緒與人際', '飲食營養'] },
};
function topicStat(s, topic) {
  return (save.stats?.[s.id]?.[topic]) || { attempts: 0, correct: 0 };
}
function topicMastery(s, topic) {
  const st = topicStat(s, topic);
  if (!st.attempts) return { pct: 0, status: '未開始', icon: '⚪', attempts: 0, correct: 0 };
  const pct = Math.round(st.correct / st.attempts * 100);
  return pct >= 80
    ? { pct, status: '已掌握', icon: '✅', attempts: st.attempts, correct: st.correct }
    : { pct, status: '練習中', icon: '🟡', attempts: st.attempts, correct: st.correct };
}
// 科目掌握度：只依已有題目測過的主題平均（未測主題不灌水也不拉低，另標示已測主題數）
function subjectMastery(s) {
  const assessed = KNOWLEDGE[s.id].topics.filter(t => topicStat(s, t).attempts > 0);
  if (!assessed.length) return { pct: 0, assessed: 0, total: KNOWLEDGE[s.id].topics.length };
  const pct = Math.round(assessed.reduce((a, t) => a + topicMastery(s, t).pct, 0) / assessed.length);
  return { pct, assessed: assessed.length, total: KNOWLEDGE[s.id].topics.length };
}
// 弱項建議：已測但未掌握的主題優先，其次未開始的主題
function weakAdvice(s) {
  const topics = KNOWLEDGE[s.id].topics;
  const weak = topics.filter(t => topicStat(s, t).attempts > 0 && topicMastery(s, t).pct < 80);
  if (weak.length) return `💪 建議多練習：${weak.join('、')}`;
  const unstarted = topics.filter(t => !topicStat(s, t).attempts);
  if (unstarted.length) return `🌱 還沒開始：${unstarted.join('、')}（題庫擴充中）`;
  return '🌟 全部主題都掌握了，太厲害了！';
}
// 熟練度等級與錯誤率（依實際答題紀錄：每題第一次作答計入技能統計）
function skillLevel(tm) {
  if (!tm.attempts) return '未開始';
  if (tm.pct >= 100 && tm.attempts >= 2) return '精通';
  if (tm.pct >= 80) return '熟練';
  if (tm.pct >= 50) return '進步中';
  return '練習中';
}
const errorRate = tm => tm.attempts ? Math.round((tm.attempts - tm.correct) / tm.attempts * 100) : null;
function recordAnswer(s, qIndex, isCorrect) {
  const topic = KNOWLEDGE[s.id].questionTopics[qIndex];
  if (!topic) return;
  save.stats = save.stats || {};
  save.stats[s.id] = save.stats[s.id] || {};
  const st = save.stats[s.id][topic] || { attempts: 0, correct: 0 };
  st.attempts += 1;
  if (isCorrect) { st.correct += 1; addSubjectXp(s, 10); } // 經驗=能力累積：答對 +10%
  save.stats[s.id][topic] = st;
}

// ---------- 各科經驗（能力累積）/ 寵物 / 進化核心 ----------
const PET_FOUNDATION_XP = 30; // 獲得夥伴的基礎門檻：該科經驗達 30%
const subjectXpOf = s => Math.min(100, Math.max(0, Math.round(Number(save.subjectXp?.[s.id])) || 0));
function addSubjectXp(s, n) {
  save.subjectXp = save.subjectXp || {};
  save.subjectXp[s.id] = Math.min(100, subjectXpOf(s) + n);
  return save.subjectXp[s.id];
}
const petOwned = s => !!save.petsOwned?.[s.id];
const petStageOf = s => Math.min(3, Math.max(0, Math.round(Number(save.petStages?.[s.id])) || 0));
const coresOf = s => Math.max(0, Math.round(Number(save.cores?.[s.id])) || 0);
const foundationMet = s => subjectXpOf(s) >= PET_FOUNDATION_XP || questState(s) === 'done';
// 進化條件：該科經驗 100% ＋ 擁有進化核心（總考驗通關），缺一不可
function evolveCheck(s) {
  const xp = subjectXpOf(s), core = coresOf(s), stage = petStageOf(s);
  const missing = [];
  if (!petOwned(s)) missing.push(`還沒有${s.pet}夥伴`);
  if (stage >= 3) missing.push('已經是完全體');
  if (xp < 100) missing.push(`${s.name}經驗還差 ${100 - xp}%（目前 ${xp}%）`);
  if (core < 1) missing.push(`還沒有${s.name}進化核心（通過${s.name}總考驗獲得）`);
  return { ok: missing.length === 0, xp, core, stage, missing };
}

// ---------- HUD / 共用 ----------
function refreshHud() {
  $('levelText').textContent = `Lv.${save.player.level} ${save.player.name}`;
  $('gradeBadge').textContent = `🎒 ${gradeName()}`;
  $('gradePct').textContent = `年級進度 ${gradeProgress()}%`;
  $('gradeFill').style.width = `${gradeProgress()}%`;
  $('xpFill').style.width = `${save.player.xp / (save.player.level * 100) * 100}%`;
  $('coinText').textContent = `🪙 ${save.player.coins}　⭐ ${save.player.stars}　🍖 ${save.player.food || 0}`;
  $('btnLow').textContent = save.settings.lowPerf ? '🌿 低效能：開' : '🌿 低效能';
  const t = todaySubject();
  $('todayQuest').textContent = `${t.name}・${t.title}${questState(t) === 'done' ? '（已完成，再玩一次）' : ''}`;
  $('todayReward').textContent = `獎勵：${t.reward.xp} 經驗・${t.reward.coins} 金幣・${t.reward.food} 飼料`;
  $('npcTag').textContent = `❗ 村長爺爺・${t.name}任務`;
}
let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
function bubble(msg) { $('petBubble').textContent = msg; }
function persist() { storeSave(save); refreshHud(); renderSubjectRow(); }
function openPanel(html) { $('panelContent').innerHTML = html; $('panel').classList.remove('hidden'); updateWorldControls(); }
function closePanel() { $('panel').classList.add('hidden'); monster.visible = false; updateWorldControls(); }
$('panelClose').onclick = closePanel;
$('panel').addEventListener('click', e => { if (e.target === $('panel')) closePanel(); });

// ---------- 三層介面切換 ----------
let screen = 'home'; // home | subjects | world
function showHome() {
  screen = 'home';
  $('homeScreen').classList.remove('hidden');
  $('subjectScreen').classList.add('hidden');
  $('npcTag').classList.add('hidden');
  $('baseTag').classList.add('hidden');
  for (const id of ['petHomeTag', 'shopTag', 'gateTag']) $(id).classList.add('hidden');
  applyMode();
  updateWorldControls();
  refreshHud();
  bubble('墨狐：點「開始今日冒險」，我帶你去！');
}
function showSubjects() {
  screen = 'subjects';
  $('homeScreen').classList.add('hidden');
  $('subjectScreen').classList.remove('hidden');
  updateWorldControls();
  renderSubjectCards();
}
function showWorld() {
  screen = 'world';
  $('homeScreen').classList.add('hidden');
  $('subjectScreen').classList.add('hidden');
  $('npcTag').classList.toggle('hidden', location !== 'village');
  $('baseTag').classList.toggle('hidden', location !== 'village');
  for (const id of ['petHomeTag', 'shopTag', 'gateTag']) $(id).classList.toggle('hidden', location !== 'village');
  updateWorldControls();
}
function renderSubjectRow() {
  $('subjectRow').innerHTML = SUBJECTS.map(s =>
    `<button class="subjBtn ${s.main ? '' : 'aux'}" data-subj="${s.id}" style="background:${s.color}">${s.icon} ${s.name}<small>${questState(s) === 'done' ? '✅ 已完成' : '今日推薦：' + s.title}</small></button>`).join('')
;
  document.querySelectorAll('[data-subj]').forEach(b => b.onclick = () => startAdventure(b.dataset.subj));
}
function renderSubjectCards() {
  $('subjectCards').innerHTML = SUBJECTS.map(s => `
    <button class="subjCard" data-card="${s.id}" style="background:${s.color}">
      ${questState(s) !== 'done' ? '<span class="todo">未完成</span>' : ''}
      <div class="icon">${s.icon}</div><div class="name">${s.name}</div>
      <div class="pet">${s.island}<br>夥伴：${s.pet}</div>
      <div class="rec">今日推薦：${s.title}</div>
      <div class="bar"><i style="width:${progressOf(s)}%"></i></div>
      <div class="pet">進度 ${progressOf(s)}%・${s.name}經驗 ${subjectXpOf(s)}%</div>
    </button>`).join('');
  document.querySelectorAll('[data-card]').forEach(b => b.onclick = () => startAdventure(b.dataset.card));
}
$('btnSubjectBack').onclick = showHome;
$('btnAllSubjects').onclick = showSubjects;
$('btnHome').onclick = () => { cancelNav(); closePanel(); if (location === 'base') exitBase(); showHome(); };

// 模式切換（預設自動冒險）
// 搖桿修復：只要在 3D 場景（world）且沒有面板開啟，左下搖桿永遠顯示，
// 自動冒險模式也能隨時手動移動（會中斷自動導航並切自由探索）。
function updateWorldControls() {
  const panelOpen = !$('panel').classList.contains('hidden');
  const show = screen === 'world' && !panelOpen;
  $('joystick').classList.toggle('hidden', !show);
  $('btnInteract').classList.toggle('hidden', !show);
  $('btnModeToggle').classList.toggle('hidden', !show || location !== 'village');
  $('btnExitBase').classList.toggle('hidden', !show || location !== 'base');
  $('btnReturnVillage').classList.toggle('hidden', !show || location !== 'village' || !currentIsland);
  $('hint').classList.toggle('hidden', !show);
  if (show) refreshInteractLabel();
  $('hint').textContent = location === 'base'
    ? '左下搖桿移動・走近家具按大按鈕互動・右上出門冒險'
    : '左下搖桿移動・拖曳畫面轉鏡頭・點墨狐或 NPC 互動';
  const free = save.settings.mode === 'free';
  $('btnModeToggle').textContent = free ? '🧭 自由探索' : '🤖 自動冒險';
  $('btnModeToggle').classList.toggle('free', free);
}
function applyMode() {
  const free = save.settings.mode === 'free';
  $('modeAuto').classList.toggle('active', !free);
  $('modeFree').classList.toggle('active', free);
  updateWorldControls();
}
function setMode(mode) {
  save.settings.mode = mode;
  if (mode === 'free') cancelNav();
  persist(); applyMode();
}
$('modeAuto').onclick = () => { setMode('auto'); bubble('墨狐：自動冒險模式，點任務我帶你去！想自己走也可以推搖桿喔。'); };
$('modeFree').onclick = () => { setMode('free'); showWorld(); applyMode(); bubble('墨狐：自由探索模式，用左下搖桿走走看，推到底會跑步！'); };
$('btnModeToggle').onclick = () => {
  if (save.settings.mode === 'free') { setMode('auto'); bubble('墨狐：自動冒險模式，點任務或村長爺爺，我帶你去！'); }
  else { setMode('free'); bubble('墨狐：自由探索模式，用左下搖桿自己走，推到底跑步！'); }
};

function feedMohu() {
  if ((save.player.food || 0) < 1) {
    toast('飼料不夠啦，先去完成任務練習賺飼料吧！');
    bubble('墨狐：飼料不夠沒關係，我們去做任務賺飼料！');
    return false;
  }
  save.player.food--; save.pet.hunger = Math.min(100, save.pet.hunger + 15);
  save.pet.intimacy = Math.min(100, save.pet.intimacy + 2);
  save.pet.mood = Math.min(100, save.pet.mood + 4);
  addRecord(save, '餵墨狐吃飼料，親密度 +2'); persist(); mohu.hop();
  toast('墨狐吃得好開心！親密度 +2');
  bubble('墨狐：好好吃！謝謝你！');
  return true;
}

// 首頁四功能
document.querySelectorAll('[data-func]').forEach(b => b.onclick = () => {
  const f = b.dataset.func;
  if (f === 'pet') {
    openPanel(`<h2>🦊 我的寵物・墨狐</h2><p>${PET_STAGES[petStageOf(subjectById('chinese'))]}<br>親密度 ${save.pet.intimacy}　心情 ${save.pet.mood}　飽食 ${save.pet.hunger}<br>🍖 飼料庫存：${save.player.food || 0} 包（完成任務可以得到）</p>
      <button class="bigBtn" id="feedBtn">🍖 餵飼料</button><button class="bigBtn" id="playBtn">🎈 一起玩</button>
      <button class="bigBtn" id="goPetHome">🏠 去寵物之家</button>`);
    $('feedBtn').onclick = () => { feedMohu(); };
    $('playBtn').onclick = () => { closePanel(); petInteract(); };
    $('goPetHome').onclick = () => goFacility('petHome');
  } else if (f === 'bag') {
    openPanel(`<h2>🎒 背包</h2><p>🪙 金幣 ${save.player.coins}<br>⭐ 星星 ${save.player.stars}<br>🍖 飼料 ${save.player.food || 0} 包</p>
      <p>🛋️ 家具裝飾：${save.inventory.furniture.length ? save.inventory.furniture.join('、') : '還沒有，去購物中心看看'}<br>
      🎟️ 現實獎勵券：${save.inventory.vouchers.length ? save.inventory.vouchers.join('、') : '還沒有'}${save.inventory.pendingVouchers.length ? `<br>⏳ 待家長核准：${save.inventory.pendingVouchers.join('、')}` : ''}<br>
      💎 進化核心：${SUBJECTS.filter(x => coresOf(x) > 0).map(x => `${x.name}核心 x${coresOf(x)}`).join('、') || '還沒有，通過科目總考驗獲得'}</p>
      <button class="bigBtn" id="goShop">🛒 去購物中心</button>`);
    $('goShop').onclick = () => goFacility('shop');
  } else if (f === 'dex') {
    openPanel(`<h2>📚 寵物圖鑑</h2><p>${SUBJECTS.map(s =>
      `${s.icon} ${s.name}・${s.pet}：${petOwned(s) ? `✅ 已收集（${PET_STAGES[petStageOf(s)]}）` : `🔒 ${s.name}經驗 ${subjectXpOf(s)}%/${PET_FOUNDATION_XP}% 基礎門檻`}・💎核心 ${coresOf(s)}`).join('<br>')}</p>
      <button class="bigBtn" id="dexPetHome">🦊 去寵物之家</button>`);
    $('dexPetHome').onclick = () => goFacility('petHome');
  } else {
    enterBase(); // 首頁基地按鈕直接進小屋
  }
});

// ---------- 星光冒險基地小屋 ----------
const OUTFIT_LIST = [
  { id: 'pink', name: '🌸 粉紅冒險裝', desc: '粉紅上衣＋黃裙子' },
  { id: 'adventure', name: '🧭 藍色探險裝', desc: '藍上衣＋探險帽' },
  { id: 'forest', name: '🌿 森林綠裝', desc: '綠上衣＋葉子帽' },
  { id: 'star', name: '⭐ 星光魔法裝', desc: '紫上衣＋星星巫師帽' },
];
function snapCamera() {
  const dist = location === 'base' ? (innerWidth < innerHeight ? 13.5 : 10.5) : (innerWidth < innerHeight ? 12.5 : 10.5);
  const pitch = camPitch;
  const target = player.group.position.clone().add(new THREE.Vector3(0, location === 'base' ? 1.1 : 1.7, 0));
  camera.position.set(
    target.x - Math.sin(camYaw) * Math.cos(pitch) * dist,
    target.y + Math.sin(pitch) * dist,
    target.z - Math.cos(camYaw) * Math.cos(pitch) * dist);
  camera.lookAt(target);
}
function enterBase() {
  if (location === 'base') { showWorld(); return; }
  cancelNav(); closePanel();
  villageReturn = player.group.position.clone();
  location = 'base';
  base.group.visible = false; npc.group.visible = false; monster.visible = false;
  doorRing.visible = false; doorStar.visible = false; pathGroup.clear();
  facilityRings.forEach(r => r.visible = false);
  interior.group.visible = true;
  scene.background = new THREE.Color(0xffe3c2);
  scene.fog = new THREE.Fog(0xffe3c2, 40, 110);
  sun.castShadow = false;
  player.group.position.copy(INTERIOR_ORIGIN).add(interior.entrance);
  player.group.rotation.y = Math.PI; // 面向房間裡面
  mohu.group.position.copy(player.group.position).add(new THREE.Vector3(1.3, 0, .6));
  camYaw = Math.PI; camPitch = .5;
  snapCamera();
  showWorld();
  bubble('墨狐：歡迎回家！這裡是我們的星光冒險基地。走近家具按大按鈕就可以互動喔！');
  toast('🏡 進到星光冒險基地了！');
}
function exitBase() {
  if (location !== 'base') return;
  closePanel();
  location = 'village';
  interior.group.visible = false;
  base.group.visible = true; npc.group.visible = true;
  doorRing.visible = true; doorStar.visible = true;
  facilityRings.forEach(r => r.visible = true);
  scene.background = new THREE.Color(0x9fd8f0);
  scene.fog = new THREE.Fog(0x9fd8f0, 55, 130);
  sun.castShadow = !save.settings.lowPerf;
  const back = villageReturn || BASE_DOOR.clone();
  player.group.position.copy(back);
  mohu.group.position.copy(back).add(new THREE.Vector3(1.2, 0, 1));
  snapCamera();
  showWorld();
  bubble('墨狐：出門冒險囉！點開始今日冒險或科目島吧！');
}
$('btnExitBase').onclick = exitBase;

function nearestBasePoint() {
  if (location !== 'base') return null;
  let best = null, bestD = 2.6;
  for (const pt of interior.points) {
    const wx = INTERIOR_ORIGIN.x + pt.x, wz = INTERIOR_ORIGIN.z + pt.z;
    const d = Math.hypot(player.group.position.x - wx, player.group.position.z - wz);
    if (d < bestD) { bestD = d; best = pt; }
  }
  return best;
}
function nearBaseDoor() {
  return location === 'village' &&
    player.group.position.distanceTo(BASE_DOOR) < 2.6;
}
function nearestFacility() {
  if (location !== 'village') return null;
  let best = null, bestD = 2.9;
  for (const fac of Object.values(FACILITIES)) {
    const d = player.group.position.distanceTo(fac.point);
    if (d < bestD) { bestD = d; best = fac; }
  }
  return best;
}
function refreshInteractLabel() {
  let label = '互動';
  if (location === 'base') {
    const pt = nearestBasePoint();
    label = pt ? `${pt.icon} ${pt.label}` : '🦊 摸墨狐';
  } else if (nearBaseDoor()) label = '🏡 進基地';
  else { const fac = nearestFacility(); if (fac) label = `${fac.icon} ${fac.name}`; }
  if (label !== interactLabel) { interactLabel = label; $('btnInteract').textContent = label; }
}
function baseInteract(pt) {
  if (!pt) { petInteract(); return; }
  if (pt.id === 'pet') {
    const render = () => {
      openPanel(`<h2>🦊 寵物休息區・墨狐</h2>
        <p>親密度 ${save.pet.intimacy}　心情 ${save.pet.mood}　飽食 ${save.pet.hunger}<br>🍖 飼料庫存：${save.player.food || 0} 包（完成任務練習可以賺飼料）</p>
        <button class="bigBtn" id="baseFeed" style="font-size:20px;padding:15px 24px">🍖 餵墨狐</button>
        <button class="bigBtn" id="basePet" style="font-size:20px;padding:15px 24px">💗 摸摸墨狐</button>`);
      $('baseFeed').onclick = () => { if (feedMohu()) render(); };
      $('basePet').onclick = () => { petInteract(); render(); };
    };
    render();
  } else if (pt.id === 'wardrobe') {
    const render = () => {
      openPanel(`<h2>👗 衣櫃換裝</h2><p>選一套喜歡的衣服，馬上穿上並存檔。</p>` +
        OUTFIT_LIST.map(o =>
          `<button class="outfitBtn ${save.player.outfit === o.id ? 'wearing' : ''}" data-outfit="${o.id}">${o.name}　<small>${o.desc}</small>${save.player.outfit === o.id ? '　✅ 穿著中' : ''}</button>`).join(''));
      document.querySelectorAll('[data-outfit]').forEach(b => b.onclick = () => {
        save.player.outfit = player.setOutfit(b.dataset.outfit);
        addRecord(save, `在基地衣櫃換上${OUTFIT_LIST.find(o => o.id === save.player.outfit).name}`);
        persist(); mohu.hop(); toast('換好衣服了，真好看！');
        bubble('墨狐：哇，新衣服好適合你！');
        render();
      });
    };
    render();
  } else if (pt.id === 'trophy') {
    const done = SUBJECTS.filter(s => questState(s) === 'done');
    openPanel(`<h2>🏆 獎盃架・我的成就</h2>
      <p>🧒 冒險等級 Lv.${save.player.level}　經驗 ${save.player.xp}/${save.player.level * 100}<br>
      ⭐ 星星 ${save.player.stars}　🪙 金幣 ${save.player.coins}　🍖 飼料 ${save.player.food || 0}<br>
      🦊 墨狐親密度 ${save.pet.intimacy}<br>
      ✅ 已完成科目 ${done.length}/${SUBJECTS.length}${done.length ? '：' + done.map(s => s.icon + s.name).join('、') : '（完成第一個任務就會有獎盃喔）'}</p>`);
  } else if (pt.id === 'artwork') {
    const done = SUBJECTS.filter(s => questState(s) === 'done');
    const rows = save.records.slice(0, 8).map(r =>
      `<tr><td>${new Date(r.at).toLocaleDateString('zh-TW')}</td><td>${r.text}</td></tr>`).join('');
    openPanel(`<h2>🖼️ 作品牆・冒險紀錄</h2>
      <p>${done.length ? '已完成的任務作品：' + done.map(s => `${s.icon} ${s.name}「${s.title}」`).join('、') : '還沒有完成任務，去冒險完成第一幅作品吧！'}</p>
      ${rows ? `<table class="rec">${rows}</table>` : ''}`);
  } else if (pt.id === 'bed') {
    save.pet.mood = Math.min(100, save.pet.mood + 30);
    save.pet.hunger = Math.min(100, save.pet.hunger + 5);
    addRecord(save, '在基地床上休息，心情恢復');
    persist(); mohu.hop();
    openPanel(`<h2>🛏️ 休息一下</h2><p>躺在溫暖的床上休息，墨狐也窩在旁邊。<br>💗 心情恢復了！現在心情 ${save.pet.mood}。</p>
      <button class="bigBtn" id="bedDone" style="font-size:20px;padding:15px 24px">精神滿滿，繼續冒險</button>`);
    $('bedDone').onclick = closePanel;
    bubble('墨狐：休息好了，精神滿滿！');
  }
}

// ---------- 自動導航（A* 網格尋路 + 發光路徑 + 抵達觸發） ----------
const pathGroup = new THREE.Group();
scene.add(pathGroup);
let nav = null; // { points:[Vector3], i, onArrive, subject }
function findPath(from, to) {
  const step = 1, R = 15;
  const key = (x, z) => `${x},${z}`;
  const blocked = (x, z) => {
    if (Math.hypot(x, z) > R) return true;
    return base.colliders.some(c => Math.hypot(x - c.x, z - c.z) < c.r + .55);
  };
  const start = [Math.round(from.x), Math.round(from.z)];
  const goal = [Math.round(to.x), Math.round(to.z)];
  if (blocked(goal[0], goal[1])) return null;
  const open = new Map([[key(...start), { x: start[0], z: start[1], g: 0, f: 0, parent: null }]]);
  const seen = new Map();
  const h = (x, z) => Math.hypot(x - goal[0], z - goal[1]);
  let guard = 0;
  while (open.size && guard++ < 4000) {
    let cur = null;
    for (const n of open.values()) if (!cur || n.f < cur.f) cur = n;
    open.delete(key(cur.x, cur.z));
    seen.set(key(cur.x, cur.z), cur);
    if (cur.x === goal[0] && cur.z === goal[1]) {
      const pts = [];
      for (let n = cur; n; n = n.parent) pts.unshift(new THREE.Vector3(n.x, 0, n.z));
      pts.push(to.clone());
      return pts;
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cur.x + dx, nz = cur.z + dz, k = key(nx, nz);
      if (blocked(nx, nz) || seen.has(k)) continue;
      const g = cur.g + Math.hypot(dx, dz);
      const old = open.get(k);
      if (!old || g < old.g) open.set(k, { x: nx, z: nz, g, f: g + h(nx, nz), parent: cur });
    }
  }
  return null;
}
function drawPath(points) {
  pathGroup.clear();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd94d, emissive: 0xffb340, emissiveIntensity: 1.2 });
  for (let i = 0; i < points.length; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), mat);
    dot.position.set(points[i].x, .22, points[i].z);
    pathGroup.add(dot);
  }
}
function cancelNav() { nav = null; pathGroup.clear(); }
function navigateTo(dest, subject, onArrive) {
  const pts = findPath(player.group.position, dest);
  if (!pts || pts.length < 2) {
    // 尋路失敗替代方案：直接傳送到任務入口
    bubble('墨狐：路有點難走，我用星光傳送帶你過去！');
    player.group.position.copy(dest);
    mohu.group.position.set(dest.x + 1.2, 0, dest.z + 1);
    cancelNav();
    setTimeout(onArrive, 350);
    return;
  }
  drawPath(pts);
  nav = { points: pts, i: 1, onArrive, subject };
  bubble(`墨狐：跟著發光的路走，我們去找村長爺爺做${subject.name}任務！`);
}

// 開始冒險：首頁 1 次點擊 / 科目卡 1 次點擊，直接自動導航
function startAdventure(subjectId) {
  const s = subjectById(subjectId) || todaySubject();
  closePanel();
  if (location === 'base') exitBase();
  showWorld();
  applyMode();
  const dest = npc.group.position.clone().add(new THREE.Vector3(1.9, 0, 1.4));
  if (player.group.position.distanceTo(dest) < 1.2) { startBattle(s); return; }
  navigateTo(dest, s, () => startBattle(s));
}
$('btnStartToday').onclick = () => startAdventure(todaySubject().id);

// ---------- 回合制答題戰鬥 ----------
function startBattle(s) {
  cancelNav();
  monster.visible = true;
  monster.position.set(npc.group.position.x - 2.2, 0, npc.group.position.z - 1.8);
  monster.lookAt(player.group.position.x, 0, player.group.position.z);
  if (questState(s) !== 'done') { save.quests[s.quest] = 'active'; persist(); }
  let idx = 0, combo = 0, hp = 100;
  const firstTry = new Set(); // 每題只計第一次作答，掌握度才準確
  const dmg = Math.ceil(100 / s.questions.length);
  const render = (msg = '') => {
    const item = s.questions[idx];
    openPanel(`<h2>${s.icon} ${s.name}任務・${s.title}</h2>
      <p>🦊 墨狐 VS 👾 搗蛋小怪（第 ${idx + 1}/${s.questions.length} 回合）</p>
      <div class="battleBar" id="monsterHp"><i style="width:${hp}%"></i></div>
      <div id="comboText">${combo >= 2 ? `🔥 連擊 x${combo}！` : ''} ${msg}</div>
      <p><b>${item.q}</b></p><div id="opts"></div><p id="qHint"></p>`);
    const box = $('opts');
    item.options.forEach((opt, i) => {
      const b = document.createElement('button');
      b.className = 'opt'; b.textContent = opt;
      b.onclick = () => {
        if (!firstTry.has(idx)) { firstTry.add(idx); recordAnswer(s, idx, i === item.answer); }
        if (i === item.answer) {
          b.classList.add('right');
          combo++; hp = Math.max(0, hp - dmg - (combo >= 2 ? 5 : 0));
          mohu.hop();
          skillBall.position.copy(mohu.group.position).add(new THREE.Vector3(0, .9, 0));
          skillBall.visible = true;
          skillAnim = { from: skillBall.position.clone(), to: monster.position.clone().add(new THREE.Vector3(0, .8, 0)), t: 0 };
          bubble(combo >= 2 ? `墨狐：連擊 x${combo}！技能大爆發！` : '墨狐：答對了！技能攻擊！');
          setTimeout(() => { idx++; idx < s.questions.length ? render('打中了！') : finishBattle(s); }, AUTOTEST ? 60 : 750);
        } else {
          b.classList.add('wrong'); combo = 0;
          $('qHint').textContent = '💡 ' + item.hint + '（答錯不扣金幣，再試一次）';
          bubble('墨狐：沒關係，我陪你再想一想！');
        }
      };
      box.appendChild(b);
    });
  };
  openPanel(`<h2>👴 村長爺爺</h2><p>小冒險者，${s.name}島的搗蛋小怪出現了！用答題幫墨狐施展技能打敗牠。答錯沒關係，會有提示，不扣金幣。</p>
    <p>🎁 獎勵：${s.reward.xp} 經驗・${s.reward.coins} 金幣・${s.reward.food} 飼料</p>
    <button class="bigBtn" id="qStart" style="font-size:21px;padding:16px 30px">⚔️ 開始挑戰</button>`);
  $('qStart').onclick = () => render();
  if (AUTOTEST) setTimeout(() => $('qStart') && $('qStart').click(), 80);
}
function finishBattle(s) {
  const r = s.reward;
  const first = questState(s) !== 'done';
  save.quests[s.quest] = 'done';
  save.player.coins += r.coins; save.player.stars += r.stars;
  save.player.food = (save.player.food || 0) + r.food;
  save.pet.intimacy = Math.min(100, save.pet.intimacy + 5);
  addSubjectXp(s, 25); // 經驗=各科能力累積：完成任務 +25%（答對另 +10%/題）
  const leveled = gainXp(save, r.xp);
  addRecord(save, `完成${s.name}任務「${s.title}」，獲得 ${r.xp} 經驗、${r.coins} 金幣、${r.food} 飼料`);
  if (leveled) addRecord(save, `冒險等級提升到 Lv.${save.player.level}`);
  persist(); mohu.hop(); monster.visible = false;
  bubble('墨狐：打贏了！我們變強了！');
  const next = todaySubject();
  openPanel(`<h2>🎉 任務完成！</h2>
    <p>獲得 <b>${r.xp} 經驗</b>、<b>${r.coins} 金幣</b>、<b>${r.stars} 星星</b>、<b>${r.food} 飼料</b>，墨狐親密度 +5。<br>📈 ${s.name}經驗累積到 <b>${subjectXpOf(s)}%</b>（100%＋進化核心可以讓${s.pet}進化）${leveled ? `<br>⭐ 升級了！現在是 Lv.${save.player.level}` : ''}${first ? '' : '<br>（複習完成，獎勵照樣給你）'}</p>
    <button class="bigBtn" id="btnNext" style="font-size:20px;padding:15px 24px">▶ 下一關：${next.name}・${next.title}</button>
    <button class="bigBtn" id="btnBackHome" style="font-size:20px;padding:15px 24px">🏠 回首頁</button>`);
  $('btnNext').onclick = () => startAdventure(next.id);
  $('btnBackHome').onclick = () => { closePanel(); showHome(); };
  if (AUTOTEST) document.body.dataset.battleDone = s.id;
}

function petInteract() {
  mohu.hop();
  save.pet.intimacy = Math.min(100, save.pet.intimacy + 1);
  save.pet.mood = Math.min(100, save.pet.mood + 3);
  addRecord(save, '和墨狐玩耍，親密度 +1');
  persist();
  bubble(['墨狐：嘿嘿，好癢喔！', '墨狐：最喜歡跟你一起冒險了！', '墨狐：點開始今日冒險，我帶你去！'][Math.floor(Math.random() * 3)]);
}
function subjectProgressHtml(s) {
  const m = subjectMastery(s);
  return `
    <div class="gradeNow">${s.icon} ${s.name}　🎒 目前年級：<b>${gradeName()}</b></div>
    <div class="subjProg"><span>📈 ${s.name}經驗（能力累積）</span><b>${subjectXpOf(s)}%</b></div>
    <div class="expBar"><i style="width:${subjectXpOf(s)}%"></i></div>
    <div class="petMeta">🦊 夥伴${s.pet}：${petOwned(s) ? PET_STAGES[petStageOf(s)] : '尚未獲得'}　💎 進化核心 ${coresOf(s)}　進化條件：經驗100%＋核心（${evolveCheck(s).ok ? '✅ 已齊備，去寵物之家進化！' : '還缺：' + evolveCheck(s).missing.join('、')}）</div>
    <div class="subjProg"><span>任務完成</span><b>${progressOf(s)}%</b></div>
    <div class="subjBar"><i style="width:${progressOf(s)}%;background:${s.color}"></i></div>
    <div class="masteryRow"><span>🎯 整體熟練度 ${m.pct}%</span><small>已測技能 ${m.assessed}/${m.total}</small></div>
    <div class="masteryBar"><i style="width:${m.pct}%"></i></div>
    <h3 class="skillTitle">🧩 技能清單（${gradeName()}）</h3>
    ${KNOWLEDGE[s.id].topics.map(t => { const tm = topicMastery(s, t); const er = errorRate(tm); const weak = er !== null && er >= 50; return `
      <div class="skillCard${weak ? ' weak' : ''}">
        <div class="skillHead"><span>${tm.icon} ${t}</span><b>${skillLevel(tm)}${tm.attempts ? ' ' + tm.pct + '%' : ''}</b></div>
        <div class="masteryBar"><i style="width:${tm.pct}%"></i></div>
        <div class="skillMeta">${tm.attempts
          ? `熟練度 ${tm.pct}%　錯誤率 ${er}%（答錯 ${tm.attempts - tm.correct}/${tm.attempts} 題）${weak ? '　💪 建議多練習這個技能！' : ''}`
          : '還沒練過這個技能（題庫擴充中）'}</div>
      </div>`; }).join('')}
    <div class="weakAdvice">${weakAdvice(s)}</div>`;
}
function showRecord() {
  const rows = save.records.length
    ? save.records.map(r => `<tr><td>${new Date(r.at).toLocaleString('zh-TW')}</td><td>${r.text}</td></tr>`).join('')
    : '<tr><td>還沒有紀錄，去冒險吧！</td></tr>';
  const g = gradeOf();
  const nextGrade = g < 6 ? GRADE_NAMES[g + 1] : null;
  // 層級：科目 → 年級 → 技能 → 熟練度 → 錯誤率
  openPanel(`<h2>📖 學習進度</h2>
    <div class="gradeNow">🎒 現在練到：<b>${gradeName()}</b>　年級總進度 ${gradeProgress()}%</div>
    <div class="gradeBigBar"><i style="width:${gradeProgress()}%"></i></div>
    <div class="subjTabs">${SUBJECTS.map(s =>
      `<button class="subjTab" data-tab="${s.id}" style="background:${s.color}">${s.icon} ${s.name}</button>`).join('')}</div>
    <div id="subjProgress"></div>
    <p style="font-size:14px;color:#678">目前每科題庫 3 題，熟練度與錯誤率依實際答題紀錄計算（每題第一次作答）；其他技能題庫擴充中。</p>
    <p class="gradeNote">⬆️ 升級條件：主科任務完成 ${mainDoneCount()}/${MAIN_TOTAL}（國語、數學、英語、自然、社會全部完成）
    ＋ 通過升級考卷。${nextGrade
      ? `<br>🚧 ${nextGrade}內容建置中：目前題庫是三年級內容，題庫補齊並通過升級考卷後才能正式升${nextGrade}，現在先把三年級練熟喔！`
      : '<br>🏆 已是六年級，繼續挑戰更難的任務吧！'}</p>
    <p class="gradeNote">🦊 墨狐進化階段（跟著年級走）：<br>
    ${[3, 4, 5, 6].map(gr => `${gr === g ? '👉' : '・'} ${GRADE_NAMES[gr]}：${PET_STAGES[gr - 3]}${gr === g ? '（現在）' : ''}`).join('<br>')}</p>
    <p>🧒 ${save.player.name}　Lv.${save.player.level}　經驗 ${save.player.xp}/${save.player.level * 100}<br>
    🪙 金幣 ${save.player.coins}　⭐ 星星 ${save.player.stars}　🍖 飼料 ${save.player.food || 0}<br>
    🦊 墨狐親密度 ${save.pet.intimacy}　心情 ${save.pet.mood}　飽食 ${save.pet.hunger}</p>
    <table class="rec">${rows}</table>`);
  const selectTab = id => {
    document.querySelectorAll('.subjTab').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
    $('subjProgress').innerHTML = subjectProgressHtml(subjectById(id));
  };
  document.querySelectorAll('.subjTab').forEach(b => b.onclick = () => selectTab(b.dataset.tab));
  selectTab(todaySubject().id);
}
function showSave() {
  openPanel(`<h2>💾 存檔管理</h2>
    <p>存檔版本 v${SAVE_VERSION}，自動儲存在這支手機裡。換手機前請先匯出備份。</p>
    <button class="bigBtn" id="sExport">匯出 JSON 備份</button>
    <button class="bigBtn" id="sImport">匯入 JSON</button>
    <input type="file" id="sFile" accept="application/json" style="display:none">
    <hr>
    <h2 style="font-size:22px">👨‍👩‍👧 家長設定・年級</h2>
    <p>目前年級：<b id="parentGradeNow">${gradeName()}</b>。家長輸入 PIN 後可手動調整（例如孩子實際已升四年級）。<br>
    <span style="font-size:14px;color:#678">家長 PIN 預設 2468。目前題庫為三年級內容，調整年級只改顯示與寵物進化階段標示。</span></p>
    <input id="parentPin" type="password" inputmode="numeric" maxlength="8" placeholder="家長 PIN"
      style="font-size:20px;padding:12px;border:3px solid #bfe3f2;border-radius:14px;width:160px;text-align:center">
    <div id="gradeBtns" style="margin-top:8px">
      ${[3, 4, 5, 6].map(gr => `<button class="bigBtn gradeSetBtn" data-grade="${gr}" disabled>${GRADE_NAMES[gr]}</button>`).join('')}
    </div>
    <p style="font-size:14px;color:#678">兒童個人資料只存在本機，不會公開上傳。</p>`);
  $('parentPin').oninput = e => {
    const ok = e.target.value === '2468';
    document.querySelectorAll('.gradeSetBtn').forEach(b => b.disabled = !ok);
    if (ok) toast('家長 PIN 正確，可以調整年級');
  };
  document.querySelectorAll('.gradeSetBtn').forEach(b => b.onclick = () => {
    save.player.grade = Number(b.dataset.grade);
    save.pet.stage = save.player.grade - 3;
    addRecord(save, `家長設定年級為${gradeName()}`);
    persist();
    $('parentGradeNow').textContent = gradeName();
    toast(`已設定為${gradeName()}`);
    bubble(`墨狐：我們現在是${gradeName()}的冒險者囉！`);
  });
  $('sExport').onclick = () => { exportSave(save); toast('備份檔已下載'); };
  $('sImport').onclick = () => $('sFile').click();
  $('sFile').onchange = async e => {
    if (!e.target.files[0]) return;
    try {
      const loaded = await importSave(e.target.files[0]);
      Object.assign(save, loaded); persist(); closePanel(); showHome(); toast('存檔匯入成功！');
    } catch { toast('匯入失敗，檔案格式不正確'); }
  };
}
$('btnRecord').onclick = showRecord;
$('btnSave').onclick = showSave;
$('btnLow').onclick = () => {
  save.settings.lowPerf = !save.settings.lowPerf; persist();
  toast(save.settings.lowPerf ? '低效能模式開啟，重新整理後生效' : '低效能模式關閉，重新整理後生效');
};

// ---------- 村莊房子：寵物之家 / 購物中心 / 知識之門 ----------
function goFacility(id) {
  const fac = FACILITIES[id];
  closePanel();
  if (location === 'base') exitBase();
  showWorld(); applyMode();
  if (player.group.position.distanceTo(fac.point) < 1.4) { openFacility(id); return; }
  navigateTo(fac.point.clone(), { name: fac.name }, () => openFacility(id));
  bubble(`墨狐：跟著發光的路，我們去${fac.name}！`);
}
function openFacility(id) {
  cancelNav();
  if (id === 'petHome') showPetHome();
  else if (id === 'shop') showShop();
  else if (id === 'gate') showGate();
}
document.querySelectorAll('[data-facility]').forEach(b => b.onclick = () => goFacility(b.dataset.facility));

// 通用考驗答題（基礎考驗 / 總考驗）：答錯有提示可重試，不扣金幣不懲罰
function runChallenge(s, mode, onPass) {
  const need = mode === 'grand' ? s.questions.length : Math.ceil(s.questions.length * 2 / 3);
  let idx = 0, firstCorrect = 0;
  const firstTry = new Set();
  const render = () => {
    const item = s.questions[idx];
    openPanel(`<h2>${mode === 'grand' ? '💎' : '🌱'} ${s.name}${mode === 'grand' ? '總考驗' : '基礎考驗'}（第 ${idx + 1}/${s.questions.length} 題）</h2>
      <p>${mode === 'grand'
        ? `全部答對（第一次就答對）就能拿到<b>${s.name}進化核心</b>！答錯沒關係，有提示可以再試。`
        : `第一次答對 ${need} 題以上，就確認你有${s.name}基礎，${s.pet}會成為你的夥伴！`}</p>
      <p><b>${item.q}</b></p><div id="opts"></div><p id="qHint"></p>`);
    const box = $('opts');
    item.options.forEach((opt, i) => {
      const b = document.createElement('button');
      b.className = 'opt'; b.textContent = opt;
      b.onclick = () => {
        if (!firstTry.has(idx)) {
          firstTry.add(idx);
          recordAnswer(s, idx, i === item.answer);
          if (i === item.answer) firstCorrect++;
        }
        if (i === item.answer) {
          b.classList.add('right'); mohu.hop();
          setTimeout(() => {
            idx++;
            if (idx < s.questions.length) render();
            else if (firstCorrect >= need) onPass(firstCorrect);
            else {
              persist();
              openPanel(`<h2>💪 差一點點！</h2><p>這次第一次答對 ${firstCorrect}/${s.questions.length} 題，需要 ${need} 題。
                沒關係，不扣任何東西。先去知識之門練${s.name}累積經驗，再回來挑戰！</p>
                <button class="bigBtn" id="chRetry">🔁 再挑戰一次</button>
                <button class="bigBtn" id="chBack">🦊 回寵物之家</button>`);
              $('chRetry').onclick = () => runChallenge(s, mode, onPass);
              $('chBack').onclick = showPetHome;
            }
          }, params.get('autotest') ? 60 : 650);
        } else {
          b.classList.add('wrong');
          $('qHint').textContent = '💡 ' + item.hint + '（答錯不扣金幣，再試一次）';
        }
      };
      box.appendChild(b);
    });
  };
  render();
}

function showPetHome() {
  const cards = SUBJECTS.map(s => {
    const owned = petOwned(s), xp = subjectXpOf(s), chk = evolveCheck(s);
    const diff = Math.max(0, PET_FOUNDATION_XP - xp);
    return `<div class="petCard${owned ? ' owned' : ''}">
      <div class="petHead"><span>${s.icon} ${s.name}・${s.pet}</span><b>${owned ? PET_STAGES[chk.stage] : '🔒 尚未獲得'}</b></div>
      <div class="expBar"><i style="width:${xp}%"></i></div>
      <div class="petMeta">📈 ${s.name}經驗 ${xp}%　💎 進化核心 ${chk.core}<br>
      ${owned
        ? (chk.ok ? '🌟 經驗100%＋核心齊備，可以進化了！' : `進化還缺：${chk.missing.join('、')}`)
        : (foundationMet(s)
          ? `✅ 已有${s.name}基礎（經驗 ${xp}%），可以領取夥伴！`
          : `🌱 基礎門檻：${s.name}經驗 ${PET_FOUNDATION_XP}%（還差 ${diff}%），或通過基礎考驗確認基礎`)}</div>
      ${!owned && foundationMet(s) ? `<button class="bigBtn" data-claim="${s.id}">🎉 領取${s.pet}夥伴</button>` : ''}
      ${!owned ? `<button class="bigBtn" data-foundation="${s.id}">🌱 挑戰${s.name}基礎考驗</button>` : ''}
      ${owned && chk.stage < 3 ? `<button class="bigBtn" data-grand="${s.id}">💎 挑戰${s.name}總考驗拿核心</button>` : ''}
      ${owned ? `<button class="bigBtn evolveBtn" data-evolve="${s.id}" ${chk.ok ? '' : 'disabled style="opacity:.45"'}>🌟 進化${s.pet}</button>` : ''}
    </div>`;
  }).join('');
  openPanel(`<h2>🦊 寵物之家</h2>
    <p>各科夥伴要先確認有基礎才能獲得；已有夥伴的科目，挑戰<b>總考驗</b>拿<b>進化核心</b>。
    經驗是各科能力的累積，<b>經驗100%＋進化核心</b>齊備才能進化下一階段。</p>${cards}`);
  document.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => claimPet(subjectById(b.dataset.claim)));
  document.querySelectorAll('[data-foundation]').forEach(b => b.onclick = () => {
    const s = subjectById(b.dataset.foundation);
    runChallenge(s, 'foundation', () => {
      addSubjectXp(s, Math.max(0, PET_FOUNDATION_XP - subjectXpOf(s)));
      claimPet(s);
    });
  });
  document.querySelectorAll('[data-grand]').forEach(b => b.onclick = () => {
    const s = subjectById(b.dataset.grand);
    runChallenge(s, 'grand', () => {
      save.cores[s.id] = coresOf(s) + 1;
      addSubjectXp(s, 15);
      addRecord(save, `通過${s.name}總考驗，獲得${s.name}進化核心`);
      persist(); mohu.hop();
      const chk = evolveCheck(s);
      openPanel(`<h2>💎 拿到${s.name}進化核心了！</h2>
        <p>${chk.ok ? `🌟 ${s.name}經驗也100%了，${s.pet}可以進化了！` : `進化還缺：${chk.missing.join('、')}。去知識之門練${s.name}累積經驗吧！`}</p>
        <button class="bigBtn" id="coreBack">🦊 回寵物之家</button>`);
      $('coreBack').onclick = showPetHome;
      bubble(`墨狐：太厲害了，${s.name}進化核心到手！`);
    });
  });
  document.querySelectorAll('[data-evolve]').forEach(b => b.onclick = () => evolvePet(subjectById(b.dataset.evolve)));
}
function claimPet(s) {
  save.petsOwned[s.id] = true;
  save.petStages[s.id] = petStageOf(s);
  addRecord(save, `在寵物之家獲得${s.name}夥伴「${s.pet}」`);
  persist(); mohu.hop();
  openPanel(`<h2>🎉 ${s.pet}成為你的夥伴了！</h2>
    <p>${s.icon} ${s.name}・${s.pet}（${PET_STAGES[petStageOf(s)]}）<br>
    接下來挑戰${s.name}總考驗拿進化核心，${s.name}經驗累積到100%就能進化！</p>
    <button class="bigBtn" id="claimBack">🦊 回寵物之家</button>`);
  $('claimBack').onclick = showPetHome;
  bubble(`墨狐：歡迎${s.pet}加入我們！`);
}
function evolvePet(s) {
  const chk = evolveCheck(s);
  if (!chk.ok) { toast(`還不能進化：${chk.missing.join('、')}`); return; }
  save.cores[s.id] = coresOf(s) - 1; // 進化消耗一顆核心
  save.petStages[s.id] = chk.stage + 1;
  if (s.id === 'chinese') save.pet.stage = save.petStages[s.id];
  addRecord(save, `${s.pet}進化成${PET_STAGES[save.petStages[s.id]]}`);
  persist(); mohu.hop();
  openPanel(`<h2>🌟✨ ${s.pet}進化了！ ✨🌟</h2>
    <p style="font-size:24px;text-align:center">${s.icon} ${s.pet}<br><b>${PET_STAGES[chk.stage]} → ${PET_STAGES[chk.stage + 1]}</b></p>
    <p>${s.name}經驗100%＋進化核心，兩樣都齊備才進化成功！下一階段一樣要經驗100%＋新的核心喔。</p>
    <button class="bigBtn" id="evoBack">🦊 回寵物之家</button>`);
  $('evoBack').onclick = showPetHome;
  bubble(`墨狐：哇！${s.pet}進化成${PET_STAGES[chk.stage + 1]}了！`);
  toast(`🌟 ${s.pet}進化成${PET_STAGES[chk.stage + 1]}！`);
}

// 購物中心：金幣或星星（分數）兌換
const SHOP_ITEMS = [
  { id: 'food3', icon: '🍖', name: '飼料 3 包', desc: '餵寵物補充親密度', price: 30, currency: 'coins' },
  { id: 'foodStar', icon: '🍖', name: '飼料 5 包', desc: '用星星換更多飼料', price: 3, currency: 'stars' },
  { id: 'outfitAdventure', icon: '🧭', name: '藍色探險裝', desc: '買了馬上穿上', price: 80, currency: 'coins', outfit: 'adventure' },
  { id: 'outfitForest', icon: '🌿', name: '森林綠裝', desc: '葉子帽造型', price: 5, currency: 'stars', outfit: 'forest' },
  { id: 'outfitStar', icon: '⭐', name: '星光魔法裝', desc: '星星巫師帽', price: 120, currency: 'coins', outfit: 'star' },
  { id: 'lamp', icon: '🛋️', name: '星光檯燈', desc: '基地家具裝飾', price: 60, currency: 'coins', furniture: '星光檯燈' },
  { id: 'plant', icon: '🪴', name: '小盆栽', desc: '基地家具裝飾', price: 4, currency: 'stars', furniture: '小盆栽' },
  { id: 'voucher', icon: '🎟️', name: '現實獎勵券', desc: '換爸爸媽媽約定的獎勵，需家長核准', price: 10, currency: 'stars', voucher: true },
];
const curIcon = c => c === 'coins' ? '🪙' : '⭐';
const balanceOf = c => c === 'coins' ? save.player.coins : save.player.stars;
function buyItem(item) {
  if (balanceOf(item.currency) < item.price) {
    toast(`${curIcon(item.currency)} 不夠啦，還差 ${item.price - balanceOf(item.currency)}，去做任務賺吧！`);
    bubble('墨狐：錢不夠沒關係，我們去冒險賺！');
    return false;
  }
  if (item.currency === 'coins') save.player.coins -= item.price; else save.player.stars -= item.price;
  let msg = '';
  if (item.id === 'food3') { save.player.food = (save.player.food || 0) + 3; msg = '飼料 +3 包'; }
  else if (item.id === 'foodStar') { save.player.food = (save.player.food || 0) + 5; msg = '飼料 +5 包'; }
  else if (item.outfit) {
    if (!save.inventory.outfits.includes(item.outfit)) save.inventory.outfits.push(item.outfit);
    save.player.outfit = player.setOutfit(item.outfit); msg = `穿上${item.name}了`;
  } else if (item.furniture) { save.inventory.furniture.push(item.furniture); msg = `${item.furniture}放進背包，基地裝飾用`; }
  else if (item.voucher) { save.inventory.pendingVouchers.push('現實獎勵券'); msg = '獎勵券待家長核准'; }
  addRecord(save, `購物中心兌換「${item.name}」，花 ${item.price} ${curIcon(item.currency)}`);
  persist(); mohu.hop();
  toast(`🛒 買好了！${msg}`);
  bubble(`墨狐：${item.name}到手！`);
  return true;
}
function showShop() {
  const pending = save.inventory.pendingVouchers.length;
  openPanel(`<h2>🛒 購物中心</h2>
    <div class="balanceBar">🪙 金幣 ${save.player.coins}　⭐ 星星 ${save.player.stars}　🍖 飼料 ${save.player.food || 0}</div>
    <p>用金幣或星星（分數）兌換想要的商品。餘額不足不會扣東西，去做任務賺就好。</p>
    <div class="shopGrid">${SHOP_ITEMS.map(it => `
      <div class="shopCard"><div class="icon">${it.icon}</div><div class="name">${it.name}</div>
      <div class="desc">${it.desc}</div>
      <button class="buyBtn" data-buy="${it.id}">${curIcon(it.currency)} ${it.price} 兌換</button></div>`).join('')}
    </div>
    ${pending ? `<p class="gradeNote">🎟️ 待家長核准的現實獎勵券 ${pending} 張。家長輸入 PIN 核准：
      <input id="shopPin" type="password" inputmode="numeric" maxlength="8" placeholder="家長 PIN"
        style="font-size:19px;padding:10px;border:3px solid #bfe3f2;border-radius:12px;width:140px;text-align:center">
      <button class="bigBtn" id="voucherApprove">✅ 家長核准</button></p>` : ''}`);
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    if (buyItem(SHOP_ITEMS.find(i => i.id === b.dataset.buy))) showShop();
  });
  const approve = $('voucherApprove');
  if (approve) approve.onclick = () => {
    if ($('shopPin').value !== '2468') { toast('家長 PIN 不正確'); return; }
    save.inventory.vouchers.push(...save.inventory.pendingVouchers);
    save.inventory.pendingVouchers = [];
    addRecord(save, '家長核准現實獎勵券');
    persist(); toast('🎟️ 獎勵券核准了！'); showShop();
  };
}

// 知識之門：選科目，帶寵物前往冒險島（場景色調＋島名＋該科任務）
const ISLAND_TINTS = { chinese: 0xffd9e8, math: 0xbfe3ff, english: 0xfff0b8, nature: 0xc9f2c9, social: 0xffe0c2, life: 0xe8dcff };
function showGate() {
  openPanel(`<h2>📖 知識之門</h2>
    <p>選一個科目，帶著墨狐穿過知識之門，前往那座冒險島答題闖關累積經驗！</p>
    <div class="gateGrid">${SUBJECTS.map(s => `
      <button class="gateBtn" data-gate="${s.id}" style="background:${s.color}">${s.icon} ${s.name}島
      <small>${s.island}<br>${s.name}經驗 ${subjectXpOf(s)}%・夥伴${s.pet}${petOwned(s) ? '✅' : '🔒'}</small></button>`).join('')}
    </div>`);
  document.querySelectorAll('[data-gate]').forEach(b => b.onclick = () => travelToIsland(subjectById(b.dataset.gate)));
}
function travelToIsland(s) {
  closePanel();
  currentIsland = s.id;
  const tint = ISLAND_TINTS[s.id];
  scene.background = new THREE.Color(tint);
  scene.fog = new THREE.Fog(tint, 55, 130);
  $('islandBanner').textContent = `${s.icon} ${s.name}島・${s.island}`;
  $('islandBanner').classList.remove('hidden');
  showWorld(); applyMode();
  bubble(`墨狐：穿過知識之門，我們到${s.name}島了！跟著發光的路去闖關累積${s.name}經驗！`);
  toast(`📖 抵達${s.name}島！`);
  const dest = npc.group.position.clone().add(new THREE.Vector3(1.9, 0, 1.4));
  if (player.group.position.distanceTo(dest) < 1.2) { startBattle(s); return; }
  navigateTo(dest, s, () => startBattle(s));
}
function returnVillage() {
  currentIsland = null;
  cancelNav(); closePanel();
  scene.background = new THREE.Color(0x9fd8f0);
  scene.fog = new THREE.Fog(0x9fd8f0, 55, 130);
  $('islandBanner').classList.add('hidden');
  player.group.position.set(0, 0, 10.5);
  mohu.group.position.set(1.2, 0, 11.5);
  showWorld();
  bubble('墨狐：回到村莊了！房子都有新功能，去看看吧。');
}
$('btnReturnVillage').onclick = returnVillage;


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
const ray = new THREE.Raycaster();
function tapAt(e) {
  const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = location === 'base' ? [mohu.group] : [mohu.group, npc.group];
  const hits = ray.intersectObjects(targets, true);
  if (!hits.length) return;
  let o = hits[0].object;
  while (o.parent && o !== mohu.group && o !== npc.group) o = o.parent;
  if (o === mohu.group) petInteract();
  else if (o === npc.group) startAdventure(todaySubject().id); // 點 NPC 自動導航前往
}
$('btnInteract').onclick = () => {
  if (location === 'base') { baseInteract(nearestBasePoint()); return; }
  if (nearBaseDoor()) { enterBase(); return; }
  const fac = nearestFacility();
  if (fac) { openFacility(fac.id); return; }
  const dNpc = player.group.position.distanceTo(npc.group.position);
  const dPet = player.group.position.distanceTo(mohu.group.position);
  if (dNpc < 4.5) startBattle(todaySubject());
  else if (dPet < 4.5) petInteract();
  else startAdventure(todaySubject().id);
};

// ---------- 主迴圈 ----------
function resize() {
  const pr = save.settings.lowPerf ? Math.min(devicePixelRatio, 1) : Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
renderSubjectRow(); showHome();

const clock = new THREE.Clock();
let fpsCount = 0, fpsTime = 0, petState = 'idle', saveTimer = 0;
const moveVec = new THREE.Vector3(), camTarget = new THREE.Vector3(), tmpV = new THREE.Vector3();

function movePlayer(dir, speed, dt) {
  player.group.position.addScaledVector(dir, speed * dt);
  const p = player.group.position;
  if (location === 'base') {
    const b = interior.bounds;
    p.x = THREE.MathUtils.clamp(p.x, INTERIOR_ORIGIN.x + b.minX, INTERIOR_ORIGIN.x + b.maxX);
    p.z = THREE.MathUtils.clamp(p.z, INTERIOR_ORIGIN.z + b.minZ, INTERIOR_ORIGIN.z + b.maxZ);
    for (const c of interior.colliders) {
      const cx = INTERIOR_ORIGIN.x + c.x, cz = INTERIOR_ORIGIN.z + c.z;
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < c.r && d > .001) { p.x = cx + dx / d * c.r; p.z = cz + dz / d * c.r; }
    }
  } else {
    const dCenter = Math.hypot(p.x, p.z);
    if (dCenter > base.radius) { p.x *= base.radius / dCenter; p.z *= base.radius / dCenter; }
    for (const c of base.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d < c.r && d > .001) { p.x = c.x + dx / d * c.r; p.z = c.z + dz / d * c.r; }
    }
  }
  const targetRot = Math.atan2(dir.x, dir.z);
  let diff = targetRot - player.group.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  player.group.rotation.y += diff * Math.min(1, dt * 12);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05) * (AUTOTEST ? 4 : 1);
  const t = clock.elapsedTime;
  let state = 'idle';

  // 手動輸入（搖桿/鍵盤）優先：中斷自動導航，切自由探索
  const manualMag = Math.hypot(joy.x, joy.y);
  const manualKeys = keys['a'] || keys['d'] || keys['w'] || keys['s'] ||
    keys['arrowleft'] || keys['arrowright'] || keys['arrowup'] || keys['arrowdown'];
  if (screen === 'world' && $('panel').classList.contains('hidden') && (manualMag > .18 || manualKeys)) {
    if (nav) { cancelNav(); bubble('墨狐：好，你自己走！我跟著你。'); }
    if (save.settings.mode !== 'free') { save.settings.mode = 'free'; persist(); applyMode(); }
  }

  if (nav) {
    // 自動導航：沿路徑點真移動，抵達判定後觸發任務
    const target = nav.points[nav.i];
    tmpV.copy(target).sub(player.group.position); tmpV.y = 0;
    const dist = tmpV.length();
    if (dist < .45) {
      nav.i++;
      if (nav.i >= nav.points.length) {
        const cb = nav.onArrive;
        cancelNav();
        bubble('墨狐：到了！任務開始！');
        cb();
      }
    } else {
      movePlayer(tmpV.normalize(), 4.6, dt);
      state = 'run';
    }
  } else if (screen === 'world' && $('panel').classList.contains('hidden')) {
    let ix = joy.x, iz = joy.y;
    if (keys['a'] || keys['arrowleft']) ix -= 1;
    if (keys['d'] || keys['arrowright']) ix += 1;
    if (keys['w'] || keys['arrowup']) iz -= 1;
    if (keys['s'] || keys['arrowdown']) iz += 1;
    const mag = Math.min(1, Math.hypot(ix, iz));
    const running = mag > .82 || keys['shift'];
    if (mag > .12) {
      const angle = Math.atan2(-ix, -iz) + camYaw;
      moveVec.set(Math.sin(angle), 0, Math.cos(angle));
      movePlayer(moveVec, (running ? 7.2 : 3.8) * mag, dt);
      state = running ? 'run' : 'walk';
    }
  }
  player.setAnim(state, t);

  // 墨狐跟隨
  const follow = new THREE.Vector3(
    player.group.position.x - Math.sin(player.group.rotation.y) * 1.7 + Math.cos(player.group.rotation.y) * .8, 0,
    player.group.position.z - Math.cos(player.group.rotation.y) * 1.7 - Math.sin(player.group.rotation.y) * .8);
  const toPet = follow.clone().sub(mohu.group.position); toPet.y = 0;
  const petDist = toPet.length();
  if (petDist > .35) {
    mohu.group.position.addScaledVector(toPet.normalize(), Math.min(petDist * 3.2, 9) * dt);
    mohu.group.rotation.y = Math.atan2(toPet.x, toPet.z);
    petState = 'move';
  } else petState = 'idle';
  mohu.setAnim(petState, t);

  npc.setAnim('idle', t);
  npc.mark.position.y = 2.35 + Math.sin(t * 3) * .14;
  npc.mark.rotation.y = t * 2.4;
  if (monster.visible) monster.position.y = Math.abs(Math.sin(t * 4)) * .16;
  if (location === 'village') {
    for (const a of base.animated) a.fn(t);
    doorStar.rotation.y = t * 2;
    doorStar.position.y = 3.6 + Math.sin(t * 2.4) * .16;
    const pulse = 1 + Math.sin(t * 4) * .12;
    doorRing.scale.set(pulse, pulse, 1);
    facilityRings.forEach((r, i) => { const p = 1 + Math.sin(t * 4 + i * 2) * .12; r.scale.set(p, p, 1); });
  } else {
    for (const a of interior.animated) a.fn(t);
  }
  if (screen === 'world') refreshInteractLabel();
  pathGroup.children.forEach((d, i) => { d.position.y = .22 + Math.sin(t * 5 - i * .7) * .09; });

  if (skillAnim) {
    skillAnim.t += dt * 2.6;
    skillBall.position.lerpVectors(skillAnim.from, skillAnim.to, Math.min(1, skillAnim.t));
    skillBall.position.y += Math.sin(Math.min(1, skillAnim.t) * Math.PI) * .7;
    if (skillAnim.t >= 1) { skillAnim = null; skillBall.visible = false; }
  }

  // NPC / 基地標籤投影
  if (screen === 'world' && location === 'village') {
    for (const [id, pos, h] of [['npcTag', npc.group.position, 3.1], ['baseTag', BASE_DOOR, 4.4],
      ['petHomeTag', FACILITIES.petHome.tagPos, 5.9], ['shopTag', FACILITIES.shop.tagPos, 5.9],
      ['gateTag', FACILITIES.gate.tagPos, 6.6]]) {
      tmpV.copy(pos).add(new THREE.Vector3(0, h, 0)).project(camera);
      const tag = $(id);
      tag.style.left = `${Math.max(95, Math.min(innerWidth - 95, (tmpV.x * .5 + .5) * innerWidth))}px`;
      tag.style.top = `${(-tmpV.y * .5 + .5) * innerHeight}px`;
      const toTag = pos.clone().add(new THREE.Vector3(0, h, 0)).sub(camera.position);
      const camDir = camera.getWorldDirection(new THREE.Vector3());
      tag.style.display = (tmpV.z < 1 && toTag.dot(camDir) > 0) ? '' : 'none';
    }
  }

  const dist = screen === 'home' ? 15 : location === 'base' ? (innerWidth < innerHeight ? 13.5 : 10.5)
    : innerWidth < innerHeight ? 12.5 : 10.5;
  const pitch = screen === 'home' ? .52 : camPitch;
  camTarget.copy(player.group.position).add(new THREE.Vector3(0, screen === 'home' ? -2.2 : location === 'base' ? 1.1 : 1.7, 0));
  const desired = new THREE.Vector3(
    camTarget.x - Math.sin(camYaw) * Math.cos(pitch) * dist,
    camTarget.y + Math.sin(pitch) * dist,
    camTarget.z - Math.cos(camYaw) * Math.cos(pitch) * dist);
  camera.position.lerp(desired, Math.min(1, dt * 5));
  camera.lookAt(camTarget);

  fpsCount++; fpsTime += dt;
  if (fpsTime >= .5) { $('fps').textContent = `FPS ${Math.round(fpsCount / fpsTime)}`; fpsCount = 0; fpsTime = 0; }
  saveTimer += dt;
  if (saveTimer > 10) { saveTimer = 0; storeSave(save); }

  renderer.render(scene, camera);
}
animate();

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http') && !AUTOTEST) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// 自動化測試掛鉤：?autotest=1 依序點開始→自動導航抵達→答題→獎勵存檔，結果寫入 DOM
window.__odyssey = { player, mohu, save, startAdventure, showSubjects, showHome, navigateTo, findPath, SUBJECTS, THREE,
  enterBase, exitBase, feedMohu, joy, keys, nearestBasePoint, nearBaseDoor, BASE_DOOR, FACILITIES, nearestFacility, goFacility, openFacility, showPetHome, showShop, showGate, travelToIsland, returnVillage, buyItem, SHOP_ITEMS, evolveCheck, subjectXpOf, petOwned, coresOf, petStageOf,
  get navActive() { return !!nav; }, get screen() { return screen; }, get location() { return location; }, get currentIsland() { return currentIsland; } };
if (params.get('autotest') === 'grade') {
  setTimeout(() => {
    // 模擬已練國語（注音答對2/2、詞語答錯）與數學部分，驗證掌握度計算
    save.quests.chinese01 = 'done';
    save.stats = { chinese: { '注音辨讀': { attempts: 2, correct: 2 }, '詞語用字': { attempts: 1, correct: 0 } },
      math: { '加減計算': { attempts: 1, correct: 1 } } };
    persist();
    const stored = JSON.parse(localStorage.getItem('island-odyssey-save'));
    const badge = $('gradeBadge').textContent;
    showRecord();
    document.querySelector('[data-tab="chinese"]').click();
    const bars = document.querySelectorAll('.subjTab').length;
    const masteryBars = document.querySelectorAll('.masteryBar').length;
    const topics = document.querySelectorAll('.skillCard').length;
    document.body.dataset.testResult =
      `grade-badge:${badge}|grade-fill:${$('gradeFill').style.width}|subj-bars:${bars}|mastery-bars:${masteryBars}` +
      `|topics:${topics}|chinese-mastery:${subjectMastery(subjectById('chinese')).pct}` +
      `|stored-grade:${stored.player.grade}|stored-version:${stored.version}|panel:${$('panelContent').textContent.includes('技能清單')}` +
      `|error-rate:${$('panelContent').textContent.includes('錯誤率 100%')}|weak:${document.querySelectorAll('.skillCard.weak').length}`;
  }, 700);
} else if (params.get('autotest') === 'houses-shot') {
  setTimeout(() => {
    showWorld();
    player.group.position.set(0, 0, 2.5); player.group.rotation.y = Math.PI;
    mohu.group.position.set(1.3, 0, 3.4);
    camYaw = Math.PI; camPitch = .42; snapCamera();
    document.body.dataset.testResult = 'houses-shot|screen:' + screen;
  }, 700);
} else if (params.get('autotest') === 'houses') {
  const steps = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const answerCorrectly = async () => {
    for (let n = 0; n < 12; n++) {
      const opts = document.querySelectorAll('#opts .opt');
      if (!opts.length) break;
      const qText = [...document.querySelectorAll('#panelContent p b')].at(-1)?.textContent || '';
      const subj = SUBJECTS.flatMap(s => s.questions).find(q => qText.includes(q.q.slice(0, 6)));
      const btn = [...opts].find(o => o.textContent === (subj ? subj.options[subj.answer] : '')) || opts[0];
      btn.click(); await wait(450);
    }
  };
  (async () => {
    await wait(700);
    steps.push('save-version:' + save.version);
    // 1) 三棟房子標籤與走近互動
    showWorld();
    for (const id of ['petHome', 'shop', 'gate']) {
      player.group.position.copy(FACILITIES[id].point);
      await wait(300);
      steps.push(id + '-label:' + $('btnInteract').textContent);
      steps.push(id + '-tag-visible:' + !$(id + 'Tag').classList.contains('hidden'));
    }
    // 2) 寵物之家：未達基礎門檻顯示還差多少，基礎考驗通過領取夥伴
    save.subjectXp.math = 0; save.petsOwned.math = false; persist();
    player.group.position.copy(FACILITIES.petHome.point); await wait(200);
    $('btnInteract').click(); await wait(250);
    steps.push('pet-home-panel:' + $('panelContent').textContent.includes('寵物之家'));
    steps.push('foundation-diff:' + $('panelContent').textContent.includes('還差 30%'));
    document.querySelector('[data-foundation="math"]').click(); await wait(250);
    await answerCorrectly(); await wait(400);
    steps.push('math-pet-owned:' + petOwned(subjectById('math')));
    steps.push('claim-panel:' + $('panelContent').textContent.includes('成為你的夥伴'));
    $('claimBack').click(); await wait(250);
    // 3) 已有寵物：總考驗拿進化核心
    document.querySelector('[data-grand="math"]').click(); await wait(250);
    await answerCorrectly(); await wait(400);
    steps.push('math-core:' + coresOf(subjectById('math')));
    steps.push('core-panel:' + $('panelContent').textContent.includes('進化核心'));
    $('coreBack').click(); await wait(250);
    // 4) 進化條件：經驗未滿不可進化，補滿100%後可進化
    steps.push('evolve-missing-xp:' + $('panelContent').textContent.includes('經驗還差'));
    save.subjectXp.math = 100; persist(); showPetHome(); await wait(250);
    steps.push('evolve-ready:' + $('panelContent').textContent.includes('可以進化'));
    document.querySelector('[data-evolve="math"]').click(); await wait(250);
    steps.push('math-stage:' + petStageOf(subjectById('math')));
    steps.push('core-consumed:' + coresOf(subjectById('math')));
    steps.push('evolve-panel:' + $('panelContent').textContent.includes('進化了'));
    closePanel();
    // 5) 購物中心：金幣買飼料、星星換家具、餘額不足不扣
    save.player.coins = 50; save.player.stars = 6; save.player.food = 0; persist();
    player.group.position.copy(FACILITIES.shop.point); await wait(200);
    $('btnInteract').click(); await wait(250);
    steps.push('shop-panel:' + $('panelContent').textContent.includes('購物中心'));
    document.querySelector('[data-buy="food3"]').click(); await wait(250);
    steps.push('coins-after:' + save.player.coins);
    steps.push('food-after:' + save.player.food);
    document.querySelector('[data-buy="plant"]').click(); await wait(250);
    steps.push('stars-after:' + save.player.stars);
    steps.push('furniture:' + save.inventory.furniture.includes('小盆栽'));
    document.querySelector('[data-buy="voucher"]').click(); await wait(250);
    steps.push('insufficient-no-deduct:' + (save.player.stars === 2 && save.inventory.pendingVouchers.length === 0));
    closePanel();
    // 6) 知識之門：選數學島，切換島名/色調並自動導航開任務
    player.group.position.copy(FACILITIES.gate.point); await wait(200);
    $('btnInteract').click(); await wait(250);
    steps.push('gate-panel:' + $('panelContent').textContent.includes('知識之門'));
    document.querySelector('[data-gate="math"]').click(); await wait(300);
    steps.push('island:' + currentIsland);
    steps.push('island-banner:' + $('islandBanner').textContent.includes('數學島'));
    steps.push('return-visible:' + !$('btnReturnVillage').classList.contains('hidden'));
    // 等自動導航抵達開啟任務面板
    let arrived = false;
    for (let n = 0; n < 60; n++) { await wait(300); if ($('qStart')) { arrived = true; break; } }
    steps.push('gate-arrived-quest:' + arrived);
    const stored = JSON.parse(localStorage.getItem('island-odyssey-save') || '{}');
    steps.push('stored-version:' + stored.version);
    steps.push('stored-core-field:' + (stored.cores && 'math' in stored.cores));
    document.body.dataset.testResult = 'ok|' + steps.join('|');
    document.title = 'AUTOTEST ' + document.body.dataset.testResult;
  })().catch(e => {
    document.body.dataset.testResult = 'error|' + steps.join('|') + '|' + e.message;
    document.title = 'AUTOTEST ' + document.body.dataset.testResult;
  });
} else if (params.get('autotest') === 'base-shot') {
  setTimeout(() => {
    save.player.food = 3; persist();
    enterBase();
    player.group.position.set(INTERIOR_ORIGIN.x - .6, 0, INTERIOR_ORIGIN.z + 2.2);
    player.group.rotation.y = Math.PI + .5;
    mohu.group.position.set(INTERIOR_ORIGIN.x + 1.4, 0, INTERIOR_ORIGIN.z + 2.6);
    camYaw = Math.PI; camPitch = .46;
    document.body.dataset.testResult = 'base-shot|location:' + location;
  }, 700);
} else if (params.get('autotest') === 'base') {
  const steps = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  (async () => {
    await wait(700);
    // 舊存檔升級相容：模擬 v3 存檔欄位
    steps.push('save-version:' + save.version);
    save.player.food = 1; save.pet.intimacy = 10; persist();
    // 1) 走近小屋門口 -> 進基地按鈕
    showWorld();
    player.group.position.copy(BASE_DOOR);
    await wait(250);
    steps.push('door-label:' + $('btnInteract').textContent);
    $('btnInteract').click();
    await wait(250);
    steps.push('location:' + location);
    steps.push('joystick-visible:' + !$('joystick').classList.contains('hidden'));
    steps.push('exit-visible:' + !$('btnExitBase').classList.contains('hidden'));
    // 2) 室內搖桿/鍵盤移動
    const z0 = player.group.position.z;
    const joyEl = $('joystick'), jr = joyEl.getBoundingClientRect();
    const cx = jr.left + jr.width / 2, cy = jr.top + jr.height / 2;
    joyEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX: cx, clientY: cy - 40, bubbles: true }));
    joyEl.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: cx, clientY: cy - 44, bubbles: true }));
    await wait(1600);
    joyEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, clientX: cx, clientY: cy - 44, bubbles: true }));
    steps.push('moved:' + (Math.abs(player.group.position.z - z0) > .5));
    // 3) 寵物休息區餵食
    player.group.position.set(INTERIOR_ORIGIN.x + 3.1, 0, INTERIOR_ORIGIN.z + 2.9);
    await wait(700);
    steps.push('pet-label:' + $('btnInteract').textContent);
    $('btnInteract').click(); await wait(200);
    $('baseFeed').click(); await wait(200);
    steps.push('food-after-feed:' + save.player.food);
    steps.push('intimacy:' + save.pet.intimacy);
    // 飼料不足提示不懲罰
    const coinsBefore = save.player.coins;
    $('baseFeed').click(); await wait(200);
    steps.push('no-food-no-penalty:' + (save.player.coins === coinsBefore && save.player.food === 0));
    closePanel();
    // 4) 衣櫃換裝存檔
    player.group.position.set(INTERIOR_ORIGIN.x + 5.1, 0, INTERIOR_ORIGIN.z - 2.4);
    await wait(700);
    $('btnInteract').click(); await wait(200);
    document.querySelector('[data-outfit="adventure"]').click(); await wait(200);
    const stored = JSON.parse(localStorage.getItem('island-odyssey-save') || '{}');
    steps.push('outfit-saved:' + (stored.player?.outfit || 'none'));
    closePanel();
    // 5) 出門回村莊原位置
    $('btnExitBase').click(); await wait(250);
    steps.push('back-location:' + location);
    steps.push('back-at-door:' + (player.group.position.distanceTo(BASE_DOOR) < .6));
    document.body.dataset.testResult = 'ok|' + steps.join('|');
    document.title = 'AUTOTEST ' + document.body.dataset.testResult;
  })().catch(e => {
    document.body.dataset.testResult = 'error|' + steps.join('|') + '|' + e.message;
    document.title = 'AUTOTEST ' + document.body.dataset.testResult;
  });
} else if (AUTOTEST) {
  localStorage.removeItem('island-odyssey-save');
  const steps = [];
  setTimeout(() => {
    steps.push('home:' + screen);
    $('btnStartToday').click(); steps.push('clicked-start');
    const iv = setInterval(() => {
      const panelOpen = !$('panel').classList.contains('hidden');
      if (panelOpen && $('qStart')) { steps.push('arrived-panel-open'); clearInterval(iv); answerAll(); }
    }, 120);
    setTimeout(() => { if (!document.body.dataset.battleDone) finishTest(steps, 'timeout'); }, 25000);
  }, 600);
  function answerAll() {
    const iv = setInterval(() => {
      const opts = document.querySelectorAll('#opts .opt');
      if (document.body.dataset.battleDone) {
        clearInterval(iv);
        steps.push('battle-done:' + document.body.dataset.battleDone);
        const stored = JSON.parse(localStorage.getItem('island-odyssey-save') || '{}');
        steps.push('saved-coins:' + (stored.player?.coins ?? -1));
        steps.push('saved-food:' + (stored.player?.food ?? -1));
        steps.push('quest:' + (stored.quests?.chinese01 ?? 'none'));
        finishTest(steps, 'ok');
        return;
      }
      if (opts.length) {
        // 依題目找正確答案文字
        const qText = document.querySelector('#panelContent p b')?.textContent || '';
        const subj = SUBJECTS.flatMap(s => s.questions).find(q => qText.includes(q.q.slice(0, 6)));
        const correct = subj ? subj.options[subj.answer] : null;
        const btn = [...opts].find(o => o.textContent === correct) || opts[0];
        btn.click();
      }
    }, 220);
  }
  function finishTest(steps, status) {
    document.body.dataset.testResult = status + '|' + steps.join('|');
    document.title = 'AUTOTEST ' + document.body.dataset.testResult;
  }
}
