import React from 'react';
import { createRoot } from 'react-dom/client';
import { eventNames } from '@party-pool/shared';
import { controllerColors, useControllerAppState } from './main';

function App(): JSX.Element {
  const {
    joinDraft,
    setJoinDraft,
    snapshot,
    joinedPlayer,
    latestPlayerState,
    error,
    clearError,
    controllerHint,
    payloadPath,
    joinRoom,
    setReady,
    sendInput,
    sendInputRelease,
    reset,
    mode,
    status,
    roomCode,
    readyPlayers,
    currentGameTitle,
    layoutType,
    primaryActionLabel,
    secondaryActionLabel,
    isReady,
    canSendInput,
    hasJoined,
    roundResult,
    finalResult
  } = useControllerAppState();

  const playerCount = snapshot.room.players.length;

  return (
    <main style={styles.page}>
      <section style={styles.heroCard}>
        <div>
          <p style={styles.kicker}>Party Pool / controller</p>
          <h1 style={styles.h1}>Join → Ready → Play → Result</h1>
          <p style={styles.subtitle}>現在 controller 會保留玩家 identity / reconnect token，並依當前 round 自動切換 Balloon Pump Rush 或 Dodge Drop 控制方式。</p>
          <p style={styles.statusMuted}>Runtime: {mode} / transport status: {status}</p>
        </div>
        <button onClick={reset} style={styles.secondaryButton}>Reset local identity</button>
      </section>

      <section style={styles.grid}>
        <article style={styles.panel}>
          <h2 style={styles.h2}>1. Join room</h2>
          <label style={styles.label}>
            Room code
            <input
              value={joinDraft.roomCode}
              onChange={(event) => {
                clearError();
                setJoinDraft({ ...joinDraft, roomCode: event.target.value.toUpperCase() });
              }}
              style={styles.input}
            />
          </label>
          <label style={styles.label}>
            Player name
            <input
              value={joinDraft.playerName}
              onChange={(event) => {
                clearError();
                setJoinDraft({ ...joinDraft, playerName: event.target.value });
              }}
              style={styles.input}
            />
          </label>
          <div>
            <div style={styles.labelText}>Color</div>
            <div style={styles.colorGrid}>
              {controllerColors.map((color) => {
                const active = joinDraft.color === color;
                return (
                  <button
                    key={color}
                    onClick={() => {
                      clearError();
                      setJoinDraft({ ...joinDraft, color });
                    }}
                    style={{ ...styles.colorButton, borderColor: active ? '#f8fafc' : 'transparent' }}
                  >
                    <span style={{ ...styles.colorChip, background: colorToken[color] }} />
                    {color}
                  </button>
                );
              })}
            </div>
          </div>
          <button onClick={joinRoom} style={styles.primaryButton}>Join room {roomCode}</button>
          {joinedPlayer ? (
            <p style={styles.statusGood}>Joined as <strong>{joinedPlayer.name}</strong> · {joinedPlayer.id}</p>
          ) : (
            <p style={styles.statusMuted}>先 join，之後重新整理也會自動嘗試 resume。</p>
          )}
          {error ? <p style={styles.statusError}>{error}</p> : null}
        </article>

        <article style={styles.panel}>
          <h2 style={styles.h2}>2. Lobby status</h2>
          <div style={styles.statRow}>
            <Metric label="Room" value={roomCode} />
            <Metric label="Players" value={playerCount} />
            <Metric label="Ready" value={`${readyPlayers}/${playerCount || 0}`} />
          </div>
          <p style={styles.subtitle}>{hasJoined ? '準備好後按 Ready；host 端會在 screen app 啟動 round。' : '等待你加入房間。'}</p>
          <button onClick={() => setReady(!isReady)} disabled={!hasJoined} style={{ ...styles.readyButton, opacity: hasJoined ? 1 : 0.5 }}>
            {isReady ? 'Cancel Ready' : 'Mark Ready'}
          </button>
        </article>
      </section>

      <section style={styles.grid}>
        <article style={styles.panel}>
          <h2 style={styles.h2}>3. {currentGameTitle}</h2>
          <p style={styles.subtitle}>{controllerHint}</p>
          {layoutType === 'dual-zone' ? (
            <div style={styles.dualZoneWrap}>
              <HoldButton label={primaryActionLabel} color="#38bdf8" disabled={!canSendInput} onDown={() => sendInput('left')} onUp={() => sendInputRelease('left')} />
              <HoldButton label={secondaryActionLabel} color="#f97316" disabled={!canSendInput} onDown={() => sendInput('right')} onUp={() => sendInputRelease('right')} />
            </div>
          ) : (
            <button onClick={() => sendInput()} disabled={!canSendInput} style={{ ...styles.tapButton, opacity: canSendInput ? 1 : 0.5 }}>
              {primaryActionLabel}
            </button>
          )}
          <div style={styles.statRow}>
            <Metric label="Status" value={snapshot.room.status} />
            <Metric label="Round" value={snapshot.room.activeRound ? `${snapshot.room.currentRoundIndex + 1}/${snapshot.room.totalRounds}` : `${snapshot.room.currentRoundIndex}/${snapshot.room.totalRounds}`} />
            <Metric label="Game" value={snapshot.round?.gameId ?? 'waiting'} />
          </div>
          <pre style={styles.preCompact}>{JSON.stringify(latestPlayerState ?? { note: 'No player state yet.' }, null, 2)}</pre>
        </article>

        <article style={styles.panel}>
          <h2 style={styles.h2}>4. Result + payload trace</h2>
          {roundResult ? <pre style={styles.preCompact}>{JSON.stringify(roundResult, null, 2)}</pre> : <p style={styles.statusMuted}>Round result 會在每局結束後出現在這裡。</p>}
          {finalResult ? <pre style={styles.preCompact}>{JSON.stringify(finalResult, null, 2)}</pre> : null}
          <div style={styles.smallCard}>
            <div style={styles.labelText}>Payload path</div>
            <ol style={styles.pathList}>
              {payloadPath.map((item) => <li key={item}>{item}</li>)}
            </ol>
          </div>
          <p style={styles.statusMuted}><code>{eventNames.controllerInput}</code> last payload</p>
          <pre style={styles.preCompact}>{JSON.stringify(snapshot.lastInputEvent ?? { note: 'No input yet.' }, null, 2)}</pre>
        </article>
      </section>
    </main>
  );
}

function Metric(props: { label: string; value: string | number }): JSX.Element {
  return (
    <div style={styles.metricCard}>
      <div style={styles.metricLabel}>{props.label}</div>
      <div style={styles.metricValue}>{props.value}</div>
    </div>
  );
}

function HoldButton(props: { label: string; color: string; disabled: boolean; onDown(): void; onUp(): void }): JSX.Element {
  return (
    <button
      onPointerDown={props.onDown}
      onPointerUp={props.onUp}
      onPointerCancel={props.onUp}
      onPointerLeave={props.onUp}
      disabled={props.disabled}
      style={{ ...styles.zoneButton, background: props.color, opacity: props.disabled ? 0.5 : 1 }}
    >
      {props.label}
    </button>
  );
}

const colorToken: Record<string, string> = {
  pink: '#f472b6',
  sky: '#38bdf8',
  mint: '#34d399',
  yellow: '#facc15',
  orange: '#fb923c',
  purple: '#c084fc',
  grape: '#8b5cf6',
  slate: '#94a3b8'
};

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', padding: 24, background: 'linear-gradient(180deg, #111827 0%, #0f172a 100%)', color: '#e2e8f0', fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif' },
  heroCard: { display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', padding: 24, borderRadius: 24, background: 'rgba(15, 23, 42, 0.92)', border: '1px solid rgba(148, 163, 184, 0.18)', marginBottom: 20 },
  kicker: { margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#67e8f9', fontSize: 12 },
  h1: { margin: 0, fontSize: 'clamp(2rem, 4vw, 3.5rem)', lineHeight: 1.05 },
  h2: { marginTop: 0, marginBottom: 12, fontSize: 22 },
  subtitle: { marginTop: 8, color: '#cbd5e1', lineHeight: 1.6 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, marginBottom: 20 },
  panel: { padding: 20, borderRadius: 24, background: 'rgba(15, 23, 42, 0.78)', border: '1px solid rgba(148, 163, 184, 0.18)', boxShadow: '0 20px 60px rgba(15, 23, 42, 0.28)' },
  label: { display: 'grid', gap: 8, marginBottom: 12, color: '#cbd5e1', fontSize: 14 },
  labelText: { marginBottom: 8, color: '#cbd5e1', fontSize: 14 },
  input: { width: '100%', borderRadius: 14, border: '1px solid rgba(148, 163, 184, 0.22)', background: '#020617', color: '#f8fafc', padding: '14px 16px', fontSize: 16, boxSizing: 'border-box' },
  colorGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginBottom: 16 },
  colorButton: { display: 'flex', alignItems: 'center', gap: 10, borderRadius: 16, border: '1px solid transparent', background: 'rgba(30, 41, 59, 0.8)', color: '#f8fafc', padding: '12px 14px', cursor: 'pointer', textTransform: 'capitalize' },
  colorChip: { width: 16, height: 16, borderRadius: 999 },
  primaryButton: { width: '100%', padding: '14px 18px', borderRadius: 16, border: 'none', background: 'linear-gradient(135deg, #22c55e, #14b8a6)', color: '#032015', fontSize: 16, fontWeight: 800, cursor: 'pointer' },
  secondaryButton: { padding: '12px 16px', borderRadius: 14, border: '1px solid rgba(148, 163, 184, 0.3)', background: 'transparent', color: '#e2e8f0', cursor: 'pointer' },
  readyButton: { width: '100%', padding: '14px 18px', borderRadius: 16, border: 'none', background: 'linear-gradient(135deg, #fde68a, #f59e0b)', color: '#422006', fontSize: 16, fontWeight: 800, cursor: 'pointer' },
  tapButton: { width: '100%', minHeight: 180, borderRadius: 32, border: 'none', background: 'radial-gradient(circle at top, #f9a8d4 0%, #f472b6 30%, #db2777 100%)', color: '#fff1f2', fontSize: 44, fontWeight: 900, letterSpacing: '0.02em', cursor: 'pointer', boxShadow: '0 30px 80px rgba(244, 114, 182, 0.28)' },
  dualZoneWrap: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 },
  zoneButton: { minHeight: 180, borderRadius: 28, border: 'none', color: '#082f49', fontSize: 40, fontWeight: 900, cursor: 'pointer' },
  statRow: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 16 },
  metricCard: { padding: 14, borderRadius: 16, background: 'rgba(30, 41, 59, 0.85)' },
  metricLabel: { fontSize: 12, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' },
  metricValue: { fontSize: 24, fontWeight: 800, marginTop: 6 },
  smallCard: { marginTop: 16, borderRadius: 16, background: 'rgba(30, 41, 59, 0.85)', padding: 16 },
  pathList: { margin: 0, paddingLeft: 18, lineHeight: 1.7 },
  statusGood: { color: '#86efac', marginTop: 12 },
  statusMuted: { color: '#94a3b8', marginTop: 12 },
  statusError: { color: '#fca5a5', marginTop: 12 },
  preCompact: { marginTop: 12, whiteSpace: 'pre-wrap', overflowX: 'auto', background: '#020617', borderRadius: 16, padding: 16, border: '1px solid rgba(148, 163, 184, 0.14)' }
};

const root = document.getElementById('app');
if (root) {
  createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
}
