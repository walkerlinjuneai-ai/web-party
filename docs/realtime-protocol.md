# Realtime Protocol Draft — Party Pool

## Transport
- Primary: Socket.IO over WebSocket
- Encoding: JSON payloads
- Validation: shared zod schemas

## Connection Roles
- `screen`: 大螢幕 / host client
- `controller`: 手機控制器
- `server`: authoritative room state owner

---

## Core Events

### room:create
Client (screen) -> server
```ts
{
  hostName?: string;
  settings?: {
    roundCount?: number;
    gameMode?: 'manual' | 'random';
  };
}
```

### room:created
Server -> screen
```ts
{
  roomId: string;
  roomCode: string;
  joinUrl: string;
}
```

### room:join
Client (controller) -> server
```ts
{
  roomCode: string;
  playerName: string;
  color: string;
  reconnectToken?: string;
}
```

### room:joined
Server -> controller
```ts
{
  roomId: string;
  playerId: string;
  reconnectToken: string;
  player: {
    id: string;
    name: string;
    color: string;
  };
}
```

### room:state
Server -> all
```ts
{
  roomId: string;
  status: 'lobby' | 'starting' | 'in_round' | 'round_result' | 'final_result';
  players: Array<{
    id: string;
    name: string;
    color: string;
    isConnected: boolean;
    isReady: boolean;
  }>;
  currentRoundIndex: number;
  totalRounds: number;
}
```

### player:update-profile
Controller -> server
```ts
{
  playerName?: string;
  color?: string;
}
```

### player:ready
Controller -> server
```ts
{
  ready: boolean;
}
```

### round:start
Server -> all
```ts
{
  roundId: string;
  gameId: 'balloon-pump-rush' | 'dodge-drop';
  seed: number;
  durationMs: number;
  controllerLayout: {
    type: 'tap' | 'dual-zone';
  };
}
```

### controller:input
Controller -> server
```ts
{
  roundId: string;
  seq: number;
  ts: number;
  input:
    | { type: 'tap' }
    | { type: 'move_left_down' }
    | { type: 'move_left_up' }
    | { type: 'move_right_down' }
    | { type: 'move_right_up' };
}
```

### round:state
Server -> screen
```ts
{
  roundId: string;
  gameId: string;
  elapsedMs: number;
  players: Array<Record<string, unknown>>;
  world?: Record<string, unknown>;
}
```

### round:finish
Server -> all
```ts
{
  roundId: string;
  gameId: string;
}
```

### round:result
Server -> all
```ts
{
  roundId: string;
  gameId: string;
  rankings: Array<{
    playerId: string;
    score: number;
    placement: number;
    totalScore: number;
  }>;
}
```

### match:final-result
Server -> all
```ts
{
  rankings: Array<{
    playerId: string;
    playerName: string;
    totalScore: number;
    placement: number;
  }>;
}
```

---

## Reliability Notes
- `seq` 用於避免 controller 重送時被重複計算。
- room state 採 snapshot broadcast，避免 client 自行拼接錯誤。
- round input 可做節流；tap 類事件不應過度壓縮以免影響公平性。
- reconnect 後 server 應重新下發最新 room / round state。
