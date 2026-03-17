import React, { useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { balloonPumpRushDefinition, dodgeDropDefinition, type DodgeDropRoundState } from '@party-pool/game-core';
import { useScreenAppState, buildScreenPlayers } from './main';

function App(): JSX.Element {
  const {
    roomCodeDraft,
    setRoomCodeDraft,
    room,
    round,
    timeline,
    error,
    roundResult,
    finalResult,
    selectedGames,
    setSelectedGames,
    activeGameTitle,
    status,
    mode,
    createDemoRoom,
    watchRoom,
    queueSelectedGames,
    startOrNextRound
  } = useScreenAppState();

  const players = useMemo(() => buildScreenPlayers(room, round), [room, round]);
  const readyPlayers = room.players.filter((player) => player.isReady).length;
  const canStart = room.gameQueue.length > 0 && room.status !== 'in_round' && room.status !== 'final_result';
  const nextRoundLabel = room.currentRoundIndex >= room.gameQueue.length ? 'No more rounds' : room.currentRoundIndex === 0 ? 'Start round 1' : `Start round ${room.currentRoundIndex + 1}`;

  return (
    <main style={styles.page}>
      <section style={styles.hero}>
        <div>
          <p style={styles.kicker}>Party Pool / screen + host</p>
          <h1 style={styles.title}>{activeGameTitle}</h1>
          <p style={styles.subtitle}>screen app 現在同時是最小 host/admin 面板：建立或選擇 demo room、看 ready 狀態、queue game、start / next round、顯示 round result / final result。</p>
          <p style={styles.subtitle}>Runtime: {mode} / transport: {status}{error ? ` / error: ${error}` : ''}</p>
        </div>
        <div style={styles.heroMeta}>
          <Meta label="Room" value={room.roomCode || roomCodeDraft} />
          <Meta label="Phase" value={room.status} />
          <Meta label="Ready" value={`${readyPlayers}/${room.players.length || 0}`} />
          <Meta label="Round" value={`${Math.min(room.currentRoundIndex + (room.activeRound ? 1 : 0), room.totalRounds)}/${room.totalRounds}`} />
        </div>
      </section>

      <section style={styles.adminGrid}>
        <article style={styles.panel}>
          <h2 style={styles.panelTitle}>Host controls</h2>
          <label style={styles.label}>
            Room code
            <input value={roomCodeDraft} onChange={(event) => setRoomCodeDraft(event.target.value.toUpperCase())} style={styles.input} />
          </label>
          <div style={styles.buttonRow}>
            <button onClick={createDemoRoom} style={styles.primaryButton}>Create / reset room</button>
            <button onClick={watchRoom} style={styles.secondaryButton}>Watch room</button>
          </div>
          <div style={styles.toggleRow}>
            {[balloonPumpRushDefinition, dodgeDropDefinition].map((game) => {
              const active = selectedGames.includes(game.id);
              return (
                <button
                  key={game.id}
                  onClick={() => setSelectedGames(active ? selectedGames.filter((item) => item !== game.id) : [...selectedGames, game.id])}
                  style={{ ...styles.gameToggle, borderColor: active ? '#67e8f9' : 'rgba(148,163,184,0.2)' }}
                >
                  <strong>{game.title}</strong>
                  <span>{game.controllerLayout.type}</span>
                </button>
              );
            })}
          </div>
          <div style={styles.buttonRow}>
            <button onClick={queueSelectedGames} style={styles.queueButton}>Queue selected games</button>
            <button onClick={startOrNextRound} disabled={!canStart} style={{ ...styles.startButton, opacity: canStart ? 1 : 0.5 }}>{nextRoundLabel}</button>
          </div>
          <pre style={styles.pre}>{JSON.stringify({ roomCode: room.roomCode, gameQueue: room.gameQueue, scoreboard: room.scoreboard }, null, 2)}</pre>
        </article>

        <article style={styles.panel}>
          <h2 style={styles.panelTitle}>Lobby / result state</h2>
          <div style={styles.playerList}>
            {room.players.length === 0 ? <p style={styles.empty}>No players yet.</p> : room.players.map((player) => (
              <div key={player.id} style={styles.playerRow}>
                <div>
                  <strong>{player.name}</strong>
                  <div style={styles.smallMuted}>{player.id}</div>
                </div>
                <div style={styles.badgeRow}>
                  <span style={{ ...styles.badge, background: player.isConnected ? '#14532d' : '#3f3f46' }}>{player.isConnected ? 'connected' : 'offline'}</span>
                  <span style={{ ...styles.badge, background: player.isReady ? '#0f766e' : '#475569' }}>{player.isReady ? 'ready' : 'waiting'}</span>
                </div>
              </div>
            ))}
          </div>
          {roundResult ? <pre style={styles.pre}>{JSON.stringify(roundResult, null, 2)}</pre> : null}
          {finalResult ? <pre style={styles.pre}>{JSON.stringify(finalResult, null, 2)}</pre> : null}
        </article>
      </section>

      {round?.gameId === dodgeDropDefinition.id ? <DodgeDropView players={players} round={round.state as DodgeDropRoundState} /> : <BalloonView players={players} targetBalloonSize={Number((round?.state as { world?: { targetBalloonSize?: number } })?.world?.targetBalloonSize ?? 3.5)} />}

      <section style={styles.bottomGrid}>
        <article style={styles.panel}>
          <h2 style={styles.panelTitle}>Runtime trace</h2>
          <ol style={styles.traceList}>{timeline.map((item) => <li key={item}>{item}</li>)}</ol>
        </article>
        <article style={styles.panel}>
          <h2 style={styles.panelTitle}>Final standings</h2>
          <div style={styles.scoreboardList}>
            {room.scoreboard.map((entry) => {
              const player = room.players.find((candidate) => candidate.id === entry.playerId);
              return <div key={entry.playerId} style={styles.scoreboardRow}><span>#{entry.placement ?? '-'} {player?.name ?? entry.playerId}</span><strong>{entry.totalScore}</strong></div>;
            })}
          </div>
        </article>
      </section>
    </main>
  );
}

function BalloonView(props: { players: ReturnType<typeof buildScreenPlayers>; targetBalloonSize: number }): JSX.Element {
  return (
    <section style={styles.playerGrid}>
      {props.players.map((player) => (
        <article key={player.id} style={{ ...styles.playerCard, borderColor: player.isLeader ? '#f9a8d4' : 'rgba(148, 163, 184, 0.2)' }}>
          <div style={styles.playerHeader}>
            <div>
              <div style={styles.rankBadge}>#{player.placement}</div>
              <h2 style={styles.playerName}>{player.name}</h2>
            </div>
            <div style={{ ...styles.colorDot, background: colorToken[player.color] ?? '#94a3b8' }} />
          </div>
          <div style={styles.balloonWrap}>
            <div style={{ ...styles.balloon, width: `${90 + (player.progressPct ?? 0) * 1.4}px`, height: `${110 + (player.progressPct ?? 0) * 1.8}px`, background: player.isLeader ? 'radial-gradient(circle at 30% 30%, #fbcfe8 0%, #f472b6 40%, #db2777 100%)' : 'radial-gradient(circle at 30% 30%, #bfdbfe 0%, #60a5fa 45%, #2563eb 100%)' }} />
          </div>
          <div style={styles.progressTrack}><div style={{ ...styles.progressFill, width: `${player.progressPct ?? 0}%`, background: player.isLeader ? '#f472b6' : '#38bdf8' }} /></div>
          <div style={styles.statsRow}>
            <Stat label="pumpCount" value={player.pumpCount ?? 0} />
            <Stat label="balloonSize" value={(player.balloonSize ?? 1).toFixed(2)} />
            <Stat label="target" value={props.targetBalloonSize.toFixed(1)} />
          </div>
        </article>
      ))}
    </section>
  );
}

function DodgeDropView(props: { players: ReturnType<typeof buildScreenPlayers>; round: DodgeDropRoundState }): JSX.Element {
  return (
    <section style={styles.dodgePanel}>
      <div style={styles.dodgeArena}>
        {props.round.world.obstacles.map((obstacle) => (
          <div key={obstacle.id} style={{ ...styles.obstacle, left: `${obstacle.laneX}%`, top: `${obstacle.y}%` }} />
        ))}
        {props.players.map((player) => (
          <div key={player.id} style={{ ...styles.runner, left: `${player.x ?? 50}%`, opacity: player.alive === false ? 0.4 : 1 }}>
            <span style={{ ...styles.runnerDot, background: colorToken[player.color] ?? '#94a3b8' }} />
            <strong>{player.name}</strong>
          </div>
        ))}
      </div>
      <div style={styles.playerGrid}>
        {props.players.map((player) => (
          <article key={player.id} style={styles.playerCard}>
            <div style={styles.playerHeader}><h2 style={styles.playerName}>{player.name}</h2><div style={{ ...styles.colorDot, background: colorToken[player.color] ?? '#94a3b8' }} /></div>
            <div style={styles.statsRow}>
              <Stat label="alive" value={player.alive ? 'yes' : 'no'} />
              <Stat label="x" value={Math.round(player.x ?? 50)} />
              <Stat label="score" value={player.score} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Meta(props: { label: string; value: string }): JSX.Element { return <div style={styles.metaCard}><div style={styles.metaLabel}>{props.label}</div><div style={styles.metaValue}>{props.value}</div></div>; }
function Stat(props: { label: string; value: string | number }): JSX.Element { return <div><div style={styles.statLabel}>{props.label}</div><div style={styles.statValue}>{props.value}</div></div>; }

const colorToken: Record<string, string> = { pink: '#f472b6', sky: '#38bdf8', mint: '#34d399', yellow: '#facc15', orange: '#fb923c', purple: '#c084fc', grape: '#8b5cf6', slate: '#94a3b8' };

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', padding: 28, color: '#e2e8f0', fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif', background: 'radial-gradient(circle at top, #1d4ed8 0%, #0f172a 48%, #020617 100%)' },
  hero: { display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: 20, padding: 28, borderRadius: 28, background: 'rgba(15, 23, 42, 0.72)', border: '1px solid rgba(148, 163, 184, 0.2)', marginBottom: 18 },
  kicker: { margin: '0 0 10px', color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 12 },
  title: { margin: 0, fontSize: 'clamp(2.3rem, 5vw, 4.6rem)' },
  subtitle: { marginTop: 12, color: '#cbd5e1', lineHeight: 1.6, maxWidth: 760 },
  heroMeta: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 },
  metaCard: { padding: 16, borderRadius: 18, background: 'rgba(30, 41, 59, 0.75)' },
  metaLabel: { fontSize: 12, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' },
  metaValue: { marginTop: 6, fontSize: 24, fontWeight: 800 },
  adminGrid: { display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 18, marginBottom: 18 },
  panel: { padding: 20, borderRadius: 24, background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(148, 163, 184, 0.16)' },
  panelTitle: { marginTop: 0 },
  label: { display: 'grid', gap: 8, color: '#cbd5e1', fontSize: 14 },
  input: { width: '100%', borderRadius: 14, border: '1px solid rgba(148, 163, 184, 0.22)', background: '#020617', color: '#f8fafc', padding: '14px 16px', fontSize: 16, boxSizing: 'border-box' },
  buttonRow: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginTop: 12 },
  primaryButton: { padding: '14px 18px', borderRadius: 16, border: 'none', background: 'linear-gradient(135deg, #22c55e, #14b8a6)', color: '#032015', fontSize: 16, fontWeight: 800, cursor: 'pointer' },
  secondaryButton: { padding: '14px 18px', borderRadius: 16, border: '1px solid rgba(148,163,184,0.25)', background: 'transparent', color: '#e2e8f0', fontSize: 16, cursor: 'pointer' },
  queueButton: { padding: '14px 18px', borderRadius: 16, border: 'none', background: '#2563eb', color: '#eff6ff', fontSize: 16, fontWeight: 800, cursor: 'pointer' },
  startButton: { padding: '14px 18px', borderRadius: 16, border: 'none', background: '#f59e0b', color: '#422006', fontSize: 16, fontWeight: 800, cursor: 'pointer' },
  toggleRow: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginTop: 16 },
  gameToggle: { display: 'grid', gap: 4, textAlign: 'left', padding: 16, borderRadius: 18, background: 'rgba(30, 41, 59, 0.8)', color: '#e2e8f0', border: '1px solid rgba(148,163,184,0.2)', cursor: 'pointer' },
  playerList: { display: 'grid', gap: 10 },
  playerRow: { display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', padding: 14, borderRadius: 16, background: 'rgba(30,41,59,0.75)' },
  badgeRow: { display: 'flex', gap: 8 },
  badge: { display: 'inline-flex', padding: '6px 10px', borderRadius: 999, color: '#e2e8f0', fontSize: 12 },
  smallMuted: { color: '#94a3b8', fontSize: 12 },
  empty: { color: '#94a3b8' },
  playerGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, marginBottom: 18 },
  playerCard: { padding: 20, borderRadius: 24, border: '1px solid rgba(148, 163, 184, 0.16)', background: 'rgba(15, 23, 42, 0.8)', boxShadow: '0 24px 64px rgba(2, 6, 23, 0.32)' },
  playerHeader: { display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' },
  rankBadge: { display: 'inline-flex', padding: '6px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.08)', marginBottom: 8 },
  playerName: { margin: 0, fontSize: 26 },
  colorDot: { width: 18, height: 18, borderRadius: 999 },
  balloonWrap: { display: 'flex', justifyContent: 'center', alignItems: 'flex-end', minHeight: 260, paddingBlock: 20 },
  balloon: { borderRadius: '45% 45% 48% 48%', boxShadow: 'inset -20px -24px 60px rgba(255,255,255,0.18), 0 24px 40px rgba(15, 23, 42, 0.36)' },
  progressTrack: { width: '100%', height: 14, borderRadius: 999, overflow: 'hidden', background: 'rgba(255,255,255,0.1)' },
  progressFill: { height: '100%', borderRadius: 999 },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginTop: 16 },
  statLabel: { fontSize: 12, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' },
  statValue: { marginTop: 6, fontSize: 24, fontWeight: 800 },
  pre: { marginTop: 12, whiteSpace: 'pre-wrap', overflowX: 'auto', background: '#020617', padding: 16, borderRadius: 16 },
  dodgePanel: { marginBottom: 18 },
  dodgeArena: { position: 'relative', height: 380, borderRadius: 28, overflow: 'hidden', marginBottom: 18, background: 'linear-gradient(180deg, rgba(15,23,42,0.9), rgba(2,6,23,0.95))', border: '1px solid rgba(148,163,184,0.16)' },
  obstacle: { position: 'absolute', width: 22, height: 22, borderRadius: 999, background: '#f87171', transform: 'translate(-50%, -50%)' },
  runner: { position: 'absolute', bottom: 24, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 8 },
  runnerDot: { width: 18, height: 18, borderRadius: 999 },
  bottomGrid: { display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 18 },
  traceList: { marginTop: 0, paddingLeft: 18, lineHeight: 1.7 },
  scoreboardList: { display: 'grid', gap: 10 },
  scoreboardRow: { display: 'flex', justifyContent: 'space-between', gap: 12, padding: 14, borderRadius: 16, background: 'rgba(30,41,59,0.75)' }
};

const root = document.getElementById('app');
if (root) createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
