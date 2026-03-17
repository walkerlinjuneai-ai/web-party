# Party Pool

Party Pool 是一個可愛風格的多人派對網頁遊戲平台：大螢幕顯示遊戲畫面，玩家用手機掃 QR Code 或輸入房號加入，手機即成為控制器。

## MVP Features
- 建立房間與加入房間
- 玩家名稱 / 顏色設定
- Lobby / Ready / Start flow
- 關卡選擇或隨機
- 單關結算 / 總結算
- 兩款首發遊戲：Balloon Pump Rush、Dodge Drop

## Recommended Tech Stack
- **Frontend shell**: React + TypeScript + Vite
- **Game engine**: Phaser 3
- **Realtime**: Socket.IO
- **Monorepo**: pnpm workspace
- **Validation**: Zod
- **Testing**: Vitest + Playwright

## Proposed Structure
```text
apps/
  screen/        # 主畫面 / host / Phaser container
  controller/    # 手機控制器
  server/        # realtime room server
packages/
  shared/        # 型別 / schema / constants
  game-core/     # 遊戲擴充 contract
  ui/            # 共用 UI 元件
  games/         # 各 mini-game
```

## Key Product Flow
1. Host 開房
2. 畫面顯示 room code + QR code
3. 玩家加入並設定名字 / 顏色
4. 玩家 ready
5. Host 選遊戲順序或隨機
6. 開始遊戲
7. 每關結算
8. 最終總排名

## Current Docs
- `task.md`：需求與範圍
- `architecture.md`：系統架構與技術方案
- `docs/game-design.md`：兩款遊戲玩法與體驗設計
- `docs/realtime-protocol.md`：事件模型與 payload 草案

## Next Steps
1. 建立 workspace / app skeleton
2. 定義 shared event contracts
3. 完成 room lifecycle server
4. 完成 join / lobby / ready flow
5. 製作第一款遊戲垂直切片
