// 存檔系統：localStorage 自動存檔 + 匯出/匯入 JSON + 版本管理
export const SAVE_KEY = 'island-odyssey-save';
export const SAVE_VERSION = 5;

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    player: { name: '小冒險者', gender: 'girl', grade: 3, level: 1, xp: 0, coins: 0, stars: 0, food: 0, outfit: 'pink' },
    pet: { species: '墨狐', stage: 0, intimacy: 10, hunger: 80, mood: 80 },
    quests: { chinese01: 'available', math01: 'available', english01: 'available', nature01: 'available', social01: 'available', life01: 'available' },
    records: [],
    stats: {}, // 各科知識點答題統計 { subjectId: { topic: { attempts, correct } } }
    settings: { lowPerf: false, mode: 'auto' },
    updatedAt: new Date().toISOString(),
  };
}

function migrate(raw) {
  if (!raw || typeof raw !== 'object') return defaultSave();
  const base = defaultSave();
  const s = { ...base, ...raw, player: { ...base.player, ...(raw.player || {}) },
    pet: { ...base.pet, ...(raw.pet || {}) }, quests: { ...base.quests, ...(raw.quests || {}) },
    settings: { ...base.settings, ...(raw.settings || {}) } };
  if (!Array.isArray(s.records)) s.records = [];
  if (!s.stats || typeof s.stats !== 'object') s.stats = {};
  // 年級：舊存檔沒有 grade 時預設三年級，限制在 3~6 年級
  s.player.grade = Math.min(6, Math.max(3, Math.round(Number(s.player.grade)) || 3));
  s.pet.stage = s.player.grade - 3; // 寵物進化階段對應年級：三年級初始，四/五/六年級進化
  s.version = SAVE_VERSION; // 舊版存檔升級，不清空進度
  return s;
}

export function loadSave() {
  try { return migrate(JSON.parse(localStorage.getItem(SAVE_KEY))); }
  catch { return defaultSave(); }
}

export function storeSave(save) {
  save.updatedAt = new Date().toISOString();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { console.warn('存檔失敗', e); }
}

export function exportSave(save) {
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `island-odyssey-save-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function importSave(file) {
  return file.text().then(t => migrate(JSON.parse(t)));
}

export function addRecord(save, text) {
  save.records.unshift({ at: new Date().toISOString(), text });
  save.records = save.records.slice(0, 50);
}

export function gainXp(save, xp) {
  save.player.xp += xp;
  let leveled = false;
  while (save.player.xp >= save.player.level * 100) {
    save.player.xp -= save.player.level * 100;
    save.player.level += 1;
    leveled = true;
  }
  return leveled;
}
