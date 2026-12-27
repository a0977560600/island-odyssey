# 學習島大冒險 3.0 — ISLAND ODYSSEY

免費開源的 3D RPG 教育遊戲。台灣國小三年級開始使用，支援四、五、六年級。
目標裝置：OPPO Reno、Android 11。第一階段以連結開啟、加入手機主畫面使用；第二階段評估 Android APK。

## 目前版本：3.0 兒童 UX 可操作原型（playable-alpha）

三層介面：冒險首頁（今日任務大按鈕、主科入口國語/數學/英語/自然/社會優先＋生活輔助、寵物/背包/圖鑑/基地、自動冒險/自由探索切換）→ 科目選擇大型卡片 → 任務場景自動導航（A* 尋路、發光路徑、寵物跟隨、抵達自動開啟、尋路失敗傳送）→ 回合制答題戰鬥（連擊技能、答錯提示不扣金幣）→ 獎勵經驗/金幣/飼料。國語任務完整可玩，其他主科與生活各有 3 題簡化任務。從首頁 1 次點擊開始今日冒險，不需要找 NPC。

- 真正的 Three.js WebGL 3D 場景（浮島、小鎮、傳送門、雲朵）
- 手機觸控虛擬搖桿（推到底跑步）、第三人稱攝影機（拖曳旋轉）
- 角色待機 / 走路 / 跑步動畫；墨狐跟隨、待機 / 移動動畫、點擊互動跳躍
- 國語注音任務（3 題，答錯給提示不懲罰），完成給經驗、金幣、星星、親密度
- 成長紀錄、localStorage 自動存檔、匯出 / 匯入 JSON、存檔版本管理（v3，舊存檔自動升級不清空）
- FPS 效能監測、低效能模式（關陰影、降解析度）、WebGL2 相容檢測
- PWA manifest + Service Worker，可加入手機主畫面

## 執行方式

需要靜態伺服器（ES Module 不能用 file:// 直接開）：

```sh
npm start          # python3 -m http.server 8765
# 瀏覽器開啟 http://localhost:8765
```

Three.js 0.160.0 已本地打包在 `public/vendor/three.module.js`（MIT，授權檔同目錄），
不依賴 CDN，靜態伺服器或 GitHub Pages 即可開啟；Service Worker 快取殼層支援加入主畫面後離線開啟。

## 誠實說明：美術資產現況

- 目前角色與墨狐是**程序化 stylized 3D 模型**（Three.js 幾何部件 + 部件動畫），
  不是 Blender 製作的精緻 PBR 模型，也不是 AI 概念圖充當模型。
- 本開發環境未安裝 Blender；Blender → glTF/GLB 模型管線規格寫在 `docs/BLENDER_PIPELINE.md`，
  模型完成後放入 `public/models/` 並以 GLTFLoader 載入，程式介面（group + setAnim）保持不變。
- 六隻寵物四階段概念圖已完成設計方向，正式模型需依圖建模、綁骨、動畫。

## 目錄結構

```
public/models/{characters,pets,environment,items}  GLB 模型
public/{textures,audio,animations}
src/{core,scenes,characters,pets,combat,learning,quests,inventory,ui,save,parent}
data/{curriculum,questions,pets,items,quests}
docs/  架構、Blender 管線、授權、截圖
index.html / package.json / manifest.webmanifest / sw.js
```

## 免費開源工具鏈

GitHub（版控）+ GitHub Pages（發布）+ Three.js（WebGL 3D）+ Blender（建模動畫）
+ glTF/GLB（模型格式）+ Kenney（CC0 原型素材，見 docs/LICENSES.md）。

## 隱私

兒童個人資料只存在本機 localStorage，不公開上傳 GitHub。
正式雲端同步必須使用具身分驗證與存取權限控制的資料庫。

## 版本標籤

`initial-project`、`3d-prototype`（本機 git tag）。後續：character-system、pet-system、
learning-system、playable-alpha。
