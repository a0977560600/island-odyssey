# 技術架構與效能方案

## 技術選型結論

| 方案 | 3D 品質 | OPPO Reno 效能 | 瀏覽器相容 | 開發成本 | 更新 | APK | 離線 |
|---|---|---|---|---|---|---|---|
| **Three.js / WebGL（採用）** | 中高（stylized） | 佳，可控多邊形與陰影 | WebGL2 廣泛支援 | 低，免費開源 | 連結即更新 | Capacitor/TWA 打包 | PWA 快取 |
| Babylon.js | 高，工具完整 | 佳 | 佳 | 中，包體較大 | 連結即更新 | 可打包 | PWA 快取 |
| Unity | 最高 | 佳（原生） | WebGL 輸出包體大、載入慢 | 高，需正式建模管線 | 需重新發布 | 最佳 | 原生離線 |

第一階段連結版採用 Three.js；若第二階段決定正式 APK 且品質需求提升，再評估 Unity 或 Capacitor 包裝現有 Web 版。

## 效能預算（OPPO Reno / Android 11）

- 目標穩定 30 FPS，內建 FPS 監測顯示。
- 模型多邊形：角色 < 15k tris、寵物 < 10k tris、場景單區 < 150k tris。
- 貼圖：KTX2/Basis 壓縮、單張 ≤ 1024px（角色臉部 512px）。
- 陰影：單一方向光、2048 shadow map；低效能模式關閉陰影並限制 pixelRatio=1。
- 場景分區載入：每座島獨立場景檔，進入才載入；同時顯示角色 ≤ 12。
- 記憶體：幾何與材質共用、離開島嶼釋放資源。

## 存檔

- 第一階段 localStorage，版本欄位 `version`，舊版自動 migrate 不清空。
- 匯出/匯入 JSON 手動備份；更新程式不覆蓋存檔（Service Worker 只快取程式殼層）。
- 第二階段雲端同步：必須具身分驗證與權限控制，兒童資料不公開。

## 發布

GitHub Pages 靜態發布 + PWA 加入主畫面。Three.js 正式版改為本地 vendor 打包以支援完全離線。
