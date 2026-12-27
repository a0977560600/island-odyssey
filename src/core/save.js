// 存檔系統：localStorage 自動存檔 + 匯出/匯入 JSON + 版本管理
export const SAVE_KEY = 'island-odyssey-save';
export const SAVE_VERSION = 6;

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    player: { name: '小冒險者', gender: 'girl', grade: 3, level: 1, xp: 0, coins: 0, stars: 0, food: 0, outfit: 'pink' },
    pet: { species: '墨狐', stage: 0, intimacy: 10, hunger: 80, mood: 80 },
    quests: { chinese01: 'available', math01: 'available', english01: 'available', nature01: 'available', social01: 'available', life01: 'available' },
    records: [],
    stats: {}, // 各科知識點答題統計 { subjectId: { topic: { attempts, correct } } }
    settings: { lowPerf: false, mode: 'auto' },
    petsOwned: { chinese: true }, // 各科夥伴是否已獲得（墨狐一開始陪伴）
    petStages: { chinese: 0 }, // 各科寵物進化階段 0~3
    cores: {}, // 進化核心 { subjectId: 數量 }，通過該科總考驗獲得
    subjectXp: {}, // 各科經驗 0~100：能力累積（答對/完成任務/考驗累積）
    inventory: { furniture: [], vouchers: [], pendingVouchers: [], outfits: ['pink'] },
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
  // v6 村莊房子功能：舊存檔補預設，不清空進度
  s.petsOwned = { chinese: true, ...(raw.petsOwned || {}) };
  s.petStages = { chinese: 0, ...(raw.petStages || {}) };
  s.cores = (raw.cores && typeof raw.cores === 'object') ? raw.cores : {};
  s.subjectXp = (raw.subjectXp && typeof raw.subjectXp === 'object') ? raw.subjectXp : {};
  s.inventory = { ...base.inventory, ...(raw.inventory || {}) };
  for (const k of ['furniture', 'vouchers', 'pendingVouchers', 'outfits'])
    if (!Array.isArray(s.inventory[k])) s.inventory[k] = [...base.inventory[k]];
  // 各科經驗種子：依舊存檔已完成任務與答對紀錄換算，避免老玩家經驗歸零
  const questSubject = { chinese01: 'chinese', math01: 'math', english01: 'english', nature01: 'nature', social01: 'social', life01: 'life' };
  for (const [q, sub] of Object.entries(questSubject)) {
    if (s.subjectXp[sub] == null) {
      let seed = s.quests[q] === 'done' ? 40 : 0;
      for (const st of Object.values(s.stats[sub] || {})) seed += (st.correct || 0) * 10;
      s.subjectXp[sub] = Math.min(100, seed);
    }
    s.subjectXp[sub] = Math.min(100, Math.max(0, Math.round(Number(s.subjectXp[sub])) || 0));
    s.cores[sub] = Math.max(0, Math.round(Number(s.cores[sub])) || 0);
    s.petStages[sub] = Math.min(3, Math.max(0, Math.round(Number(s.petStages[sub])) || 0));
  }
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
