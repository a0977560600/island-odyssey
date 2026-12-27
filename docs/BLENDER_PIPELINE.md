# Blender → glTF/GLB 模型管線規格

本開發環境未安裝 Blender，以下為正式模型製作流程；完成後模型放入 `public/models/`，
程式以 Three.js GLTFLoader 載入，取代目前的程序化模型，介面（group + setAnim）不變。

## 角色（男生 / 女生）

- Stylized 3D chibi 比例（頭身比約 1:2.2），日式動漫臉型、大眼睛、有厚度的頭髮與服裝。
- 拓樸：四邊面為主，< 15k tris；UV 展開，PBR 貼圖（BaseColor / Roughness / Normal），臉部獨立材質。
- 骨架：Mixamo 相容命名（Hips/Spine/Chest/Neck/Head/Shoulder/Arm/ForeArm/Hand/UpLeg/Leg/Foot），
  臉部表情以 shape key（眨眼、微笑、驚訝）。
- 動畫（30fps，in-place）：idle、walk、run、jump、interact、victory、fail、celebrate。
- 裝備換裝：上衣/褲子/裙子/鞋子/帽子/背包為獨立 mesh，共用骨架，程式切換顯示與材質。
- 匯出：glTF Binary (.glb)，Y-up，單位公尺，角色身高約 1.35m，動畫一併打包。

## 寵物（六科 × 四階段）

墨狐（國語）、音羽鳥（英語）、齒輪兔（數學）、花芽鹿（自然）、地圖龜（社會）、陽心犬（生活）。
每階段獨立建模（不同比例、角/翅膀/尾巴/裝甲、專屬材質與光效），禁止只放大模型充當進化。
優先製作墨狐第一型態（幼年），動畫：idle、move、hop、happy、sleep、evolve 演出。
每隻 < 10k tris，專屬技能特效以粒子 + 材質 emissive 實作。

## 場景

六島 + 星光冒險基地分區建模，模組化建築/樹木/道具共用材質圖集，
LOD 兩級，碰撞以簡化圓柱/盒體在程式端定義（不使用高面數物理碰撞）。

## 授權

自製模型為專案資產；Kenney 素材為 CC0（見 LICENSES.md）；
不得使用未授權商業遊戲角色、模型或貼圖；AI 概念圖僅作設計參考，不當模型交付。
