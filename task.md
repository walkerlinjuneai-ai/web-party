# Task Brief — Party Pool

Owner: Emily (PM)
Phase: pm → arch → dev → review
Last updated: 2026-03-17

## Overview
Party Pool 是一個可愛風格的多人派對網頁遊戲平台。玩家透過手機掃描 QR Code 或輸入房號加入房間，手機作為控制器，大螢幕／電視／投影顯示主遊戲畫面。每局可由主持人選擇關卡或隨機安排，單關結束顯示該關積分，全部關卡結束後顯示總排名。

本案首發包含兩個 mini-games：
1. **Balloon Pump Rush**：玩家連續踩踏打氣機，讓自己的氣球膨脹得比別人更快更大。
2. **Dodge Drop**：玩家左右移動角色，閃避從上方掉落的障礙物，存活越久分數越高。

## Target Users / Use Cases
- 聚會主持人：快速開房、管理玩家、選擇遊戲流程。
- 一般玩家：用手機立即加入、設定名字與顏色、快速開始遊戲。
- 展場／活動場域：用一個公開螢幕 + 多支手機即時互動。

## Success Metrics
### MVP Success Metrics
- 4–8 位玩家可在 1 分鐘內加入同一房間並開始第一關。
- 房間建立到開始遊戲的平均流程小於 90 秒。
- 兩個首發 mini-games 均可獨立完成一局並正確結算分數。
- 房主可成功執行至少 3 關的混合遊戲流程並看到總積分排行。
- 控制器輸入延遲在一般區網/雲端環境下維持可玩（目標 < 150ms 體感延遲）。

## Goals (Do)
- 提供簡單直覺的房間建立 / 加入流程。
- 讓手機成為低學習成本的控制器。
- 建立可擴充的 mini-game 架構，方便後續增加新遊戲。
- 維持可愛、歡樂、適合多人同樂的視覺與互動調性。
- 採用 React + TypeScript 並保持高可維護性與可測試性。

## Non-goals (Don’t)
- 不在 MVP 納入登入系統或永久帳號。
- 不在 MVP 納入語音聊天、好友系統、商城、付費功能。
- 不在 MVP 納入跨房間社交功能或大型賽季系統。
- 不在 MVP 追求複雜 3D 視覺表現。
- 不在 MVP 提供觀戰者互動功能。

## Scope
### In Scope
- 房主建立房間、產生房號與 QR Code。
- 玩家以手機加入房間。
- 玩家輸入名稱與選擇角色顏色。
- 大螢幕顯示 lobby、遊戲中畫面、單關結算、總結算。
- 手機顯示控制介面並即時送出輸入。
- 關卡選擇 / 隨機選擇。
- 關卡輪播與回合結束結算。
- 兩款首發 mini-games。
- 基礎斷線重連處理。

### Out of Scope
- 使用者帳號系統。
- 排行榜雲端歷史保存。
- 自訂角色造型商店。
- 跨房間聊天。
- 複雜 anti-cheat 與競技排名制度。

## MVP Deliverables
- 可建立 / 加入房間的 web app。
- Screen app（主畫面）與 Controller app（手機控制器）分離。
- Realtime room 狀態同步。
- Balloon Pump Rush 完整可玩。
- Dodge Drop 完整可玩。
- 單關積分與總積分結算流程。
- 基本設計文件、事件協定、型別與模組邊界。

## Nice-to-have (Defer)
- 自訂角色貼圖與表情。
- 音效包切換。
- 主題包 / 節慶皮膚。
- 房主可調整回合數、關卡池、每關秒數。
- 観戰模式與中途加入限制策略。

## Constraints & Risks
### Tech Constraints
- 前端主技術棧必須使用 React + TypeScript。
- 架構需支援多遊戲擴充，而非把兩款遊戲硬寫死在單一 flow。
- 需同時支援桌機大螢幕與手機瀏覽器互動。

### External Dependencies
- QR Code 產生套件。
- 即時通訊層（建議 WebSocket / Socket.IO）。
- 遊戲渲染引擎（建議 Phaser）。

### Top Risks + Mitigations
1. **手機控制延遲影響遊戲體驗**  
   - 採 event-throttle / compact payload / authoritative room state。
2. **畫面端與控制器狀態不同步**  
   - 明確區分 server authority、client prediction 與 round lifecycle event。
3. **mini-game 持續增加後架構混亂**  
   - 以 game definition / plugin registry / shared contract 做模組化。

## Assumptions
- 主要使用情境是同場域多人同樂。
- 玩家不需註冊登入即可遊玩。
- 一場遊戲通常 2–8 人。
- 房主會在大螢幕端操作關卡流程。
- MVP 可先採單區域部署，不處理全球多區同步。

## Timeline
### Milestone 1 — Spec & Skeleton
- 明確完成 PRD、架構、即時事件協定、資料模型。
- 建立 monorepo / app 分層骨架。

### Milestone 2 — Core Flow
- 完成 room / lobby / join / controller / scoreboard 基本流程。
- 可建立房間、加入玩家、開始與結算。

### Milestone 3 — First Playable MVP
- 兩款 mini-games 可玩。
- 完成單關計分與總積分排行。
- 完成基本 QA 與 demo。

## Checkpoints & Demos
- Checkpoint A：房間加入流程 demo。
- Checkpoint B：單一 mini-game 垂直切片 demo。
- Checkpoint C：完整三關遊戲流程 demo。

## Acceptance Criteria (DoD)
- [x] Requirements documented.
- [x] MVP / non-goals / risks clarified.
- [x] Core room and round flow defined.
- [x] Two launch mini-games defined with scoring rules.
- [x] Handoff-ready for architecture and engineering planning.

## Stakeholders
- PM: Emily
- Architect: TBD
- Developer: TBD
- Reviewer: TBD
