# Architecture — Party Pool

Owner: Architecture
Phase: arch → dev → review
Last updated: 2026-03-17

## 1. Architecture Summary
Party Pool 採用 **React + TypeScript + Phaser + Socket.IO** 的分層架構：
- **apps/screen**：大螢幕遊戲畫面、房主控制流程、Phaser 渲染。
- **apps/controller**：手機加入房間、名稱/顏色設定、控制輸入。
- **apps/server**：房間、玩家、回合、分數、事件同步的 authoritative realtime server。
- **packages/shared**：共用型別、事件 schema、game contract、utility。
- **packages/game-core**：mini-game plugin API、round lifecycle、score adapter。
- **packages/ui**：可重用 React UI 元件與設計 tokens。

核心原則：
1. **Server authoritative**：房間狀態、回合狀態、積分由 server 決定。
2. **Game plugin architecture**：每個 mini-game 以統一介面掛載。
3. **Screen / Controller decoupled**：大螢幕與手機是不同 app，只透過事件協定互動。
4. **Shared contracts first**：所有事件與 payload 由 shared types 管理。

---

## 2. Why Phaser
推薦遊戲引擎：**Phaser 3**

### 理由
- 對 2D 派對 / arcade 類遊戲非常成熟。
- 與 React 共存常見，適合把 React 負責殼層與流程 UI，Phaser 負責遊戲渲染。
- 對 sprite、physics、animation、scene 管理夠用。
- 上手速度快，對 MVP 開發效率高。
- 比起自製 Canvas loop，更容易維持可讀性與擴充性。

### 不選其他方案的原因
- **PixiJS**：渲染強，但遊戲 lifecycle 需要自己補更多框架層。
- **Three.js**：對本案 2D 可愛派對玩法來說過重。
- **純 React + DOM**：做簡單 UI 可以，但對即時動畫與碰撞處理不理想。

---

## 3. System Components

### apps/screen
責任：
- 房主建立房間
- 顯示 QR Code / room code
- 顯示 lobby 玩家列表
- 進入遊戲流程與切換回合
- 用 Phaser 呈現 mini-game 畫面
- 顯示單關結算與總結算

### apps/controller
責任：
- 玩家加入房間
- 設定 player name / color
- 顯示等待中狀態
- 根據遊戲不同切換控制器 UI
- 發送輸入事件（tap / move-left / move-right / ready）

### apps/server
責任：
- 建立房間與 room code
- 管理 player session / reconnect token
- 廣播狀態變化
- 驗證控制事件是否合法
- 記錄 round score / total score
- 控制 round lifecycle

### packages/shared
內容：
- TypeScript domain types
- event names / payload schema
- enums / constants
- zod 驗證 schema（建議）

### packages/game-core
內容：
- GameDefinition
- GameRuntimeContext
- ScoreCalculator
- ControllerLayoutDefinition
- round hooks（setup, start, tick, finish, score）

---

## 4. Suggested Monorepo Structure
```text
party-pool/
  apps/
    screen/
    controller/
    server/
  packages/
    shared/
    game-core/
    ui/
    games/
      balloon-pump-rush/
      dodge-drop/
  docs/
  README.md
```

推薦使用 **pnpm workspace + Turbo** 或 **pnpm workspace 單純 scripts**。

---

## 5. Domain Model

### Room
```ts
interface Room {
  id: string;
  code: string;
  hostConnectionId: string;
  status: 'lobby' | 'starting' | 'in_round' | 'round_result' | 'final_result' | 'closed';
  players: PlayerSummary[];
  gameQueue: GameQueueItem[];
  currentRoundIndex: number;
  scoreboard: ScoreboardEntry[];
  settings: RoomSettings;
  createdAt: number;
}
```

### Player
```ts
interface PlayerSummary {
  id: string;
  name: string;
  color: PlayerColor;
  isConnected: boolean;
  isReady: boolean;
  controllerSessionId?: string;
}
```

### Scoreboard
```ts
interface ScoreboardEntry {
  playerId: string;
  roundScores: Record<string, number>;
  totalScore: number;
}
```

### Game Definition
```ts
interface GameDefinition<TRoundState = unknown, TInput = unknown> {
  id: string;
  title: string;
  controllerLayout: ControllerLayoutDefinition;
  createRoundState(ctx: GameSetupContext): TRoundState;
  applyInput(ctx: GameRuntimeContext<TRoundState>, input: TInput): void;
  tick?(ctx: GameRuntimeContext<TRoundState>, deltaMs: number): void;
  isRoundComplete(ctx: GameRuntimeContext<TRoundState>): boolean;
  buildRoundResult(ctx: GameRuntimeContext<TRoundState>): RoundResult;
}
```

---

## 6. Room / Round State Flow

### High-level room lifecycle
1. Host creates room
2. Screen receives room code + QR code
3. Players join from mobile
4. Players set name + color and ready up
5. Host chooses game order or random
6. Round starts
7. Mini-game runs
8. Round result shown
9. Next round or final result
10. Room reset / replay

### State machine
```text
lobby
  -> starting
  -> in_round
  -> round_result
  -> in_round (next round)
  -> final_result
  -> lobby / closed
```

---

## 7. Event Model
所有事件分為 4 類：
- `room:*` 房間流程
- `player:*` 玩家身分與狀態
- `controller:*` 手機輸入
- `round:*` 回合與分數

### Example event names
- `room:create`
- `room:created`
- `room:join`
- `room:joined`
- `room:state`
- `player:update-profile`
- `player:ready`
- `round:start`
- `round:state`
- `controller:input`
- `round:finish`
- `round:result`
- `match:final-result`

### Transport strategy
- Client → server：Socket.IO events
- Server → clients：broadcast state snapshots + targeted acknowledgements
- 低頻事件用 object payload
- 高頻輸入採 compact payload + throttle

---

## 8. Mini-game Plugin Strategy

### Design goals
- 新增遊戲時，不修改核心 room engine。
- 每個遊戲只需實作自己的 state / input / score。
- Controller UI 可以依 game definition 動態切換。

### Plugin boundaries
每個 mini-game 提供：
- metadata（id, title, duration, players）
- controller layout
- round setup
- input reducer / handler
- simulation / tick logic
- result calculator
- screen renderer adapter（若需要）

### Benefits
- 後續新增第三、第四款遊戲時，只要新增 package 與註冊。
- 測試可針對單一 game definition 做 unit test。

---

## 9. Launch Games Design Mapping

### A. Balloon Pump Rush
Controller input：
- `tap`

Server / runtime data：
- 每位玩家 tapCount
- balloonSize
- pumpingAnimationState

Scoring：
- 依最終 balloonSize 排序
- 可加上到達門檻的時間作為 tie-breaker

### B. Dodge Drop
Controller input：
- `move_left_down`
- `move_left_up`
- `move_right_down`
- `move_right_up`

Server / runtime data：
- player x-position
- falling obstacles
- hit / alive state
- survive time

Scoring：
- 存活時間越長分數越高
- 若全員未死則看剩餘血量 / 被擊中次數

---

## 10. UI/UX Principles
- Lobby 要 5 秒內看懂怎麼加入。
- QR Code + room code 同時存在，降低失敗率。
- 控制器畫面只顯示當前需要的操作，避免文字過多。
- 每局結束要有清楚 feedback：名次、分數變化、總分。
- 角色色彩飽和但區分明確，避免玩家認錯。

---

## 11. Testing Strategy
### Unit Tests
- shared event schema validation
- scoring logic
- room reducer / state transitions
- game plugin input handling

### Integration Tests
- room create / join / ready / start flow
- reconnect 流程
- round result → total score aggregation

### E2E Tests
- host 開房 + 2 players join + 開始遊戲
- Balloon Pump Rush 完整一局
- Dodge Drop 完整一局

---

## 12. Security / Abuse Considerations
- 控制事件需驗證 player 是否屬於該 room。
- room code 不作為強安全憑證，只作暫時識別。
- reconnect token 應短期有效且不可猜測。
- rate limit room create / join，避免濫用。
- 玩家名稱做長度限制與字元過濾。

---

## 13. Engineering Handoff
優先實作順序：
1. packages/shared 型別與事件契約
2. apps/server room lifecycle
3. apps/controller join + profile + ready flow
4. apps/screen lobby + scoreboard shell
5. Balloon Pump Rush 垂直切片
6. Dodge Drop 垂直切片
7. polish / reconnect / QA
