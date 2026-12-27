// 存檔系統：localStorage 自動存檔 + 匯出/匯入 JSON + 版本管理
export const SAVE_KEY = 'island-odyssey-save';
export const SAVE_VERSION = 4;

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    player: { name: '小冒險者', gender: 'girl', level: 1, xp: 0, coins: 0, stars: 0, food: 0, outfit: 'pink' },
    pet: { species: '墨狐', stage: 0, intimacy: 10, hunger: 80, mood: 80 },
    quests: { chinese01: 'available', math01: 'available', english01: 'available', nature01: 'available', social01: 'available', life01: 'available' },
    records: [],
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
