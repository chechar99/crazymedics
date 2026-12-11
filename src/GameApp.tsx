import { useEffect, useMemo, useReducer, useState, type CSSProperties } from 'react'
import {
  Activity,
  Ambulance,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bolt,
  CirclePause,
  CirclePlay,
  Clock3,
  HelpCircle,
  HeartPulse,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  UsersRound,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { HospitalScene } from './HospitalScene'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { TooltipProvider } from '@/components/ui/tooltip'
import {
  INITIAL_CASES,
  INITIAL_STAFF,
  ROLE_META,
  ROOMS,
  createCase,
  type EmergencyCase,
  type Role,
  type RoomId,
  type StaffMember,
} from './game-data'
import './GameApp.css'

type GameMode = 'intro' | 'playing' | 'paused' | 'gameover'

type HospitalEvent = {
  id: string
  title: string
  description: string
  icon: string
  actionLabel: string
  cost: number
  expires: number
  penalty: number
}

type GameState = {
  cases: EmergencyCase[]
  staff: StaffMember[]
  mode: GameMode
  timeLeft: number
  score: number
  cash: number
  reputation: number
  combo: number
  treated: number
  missed: number
  nextArrival: number
  nextEvent: number
  event: HospitalEvent | null
  lastMessage: string
}

type GameAction =
  | { type: 'START' }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'TICK' }
  | { type: 'TOGGLE_STAFF'; caseId: string; staffId: string }
  | { type: 'AUTO_ASSIGN'; caseId: string }
  | { type: 'START_TREATMENT'; caseId: string }
  | { type: 'RESOLVE_EVENT' }

const EVENT_TEMPLATES = [
  {
    title: '¡Se apagó el tomógrafo!',
    description: 'Diagnóstico trabaja a media velocidad. Reinicia el circuito antes de que se acumule la fila.',
    icon: '⚡',
    actionLabel: 'Activar generador',
    cost: 120,
    expires: 17,
    penalty: 14,
  },
  {
    title: 'Influencer en la sala',
    description: 'Quiere grabar un baile con el personal. Convéncele de donar al hospital y vuelve al trabajo.',
    icon: '📱',
    actionLabel: 'Negociar donación',
    cost: 60,
    expires: 15,
    penalty: 10,
  },
  {
    title: '¡Ascensor bloqueado!',
    description: 'Los suministros no llegan a cirugía. Envía mantenimiento antes del próximo caso crítico.',
    icon: '🧰',
    actionLabel: 'Llamar mantenimiento',
    cost: 100,
    expires: 18,
    penalty: 12,
  },
]

const TUTORIAL_STEPS = [
  {
    icon: '🚑',
    kicker: 'PASO 1 · PRIORIZA',
    title: 'Lee la cola de emergencias',
    description:
      'Cada paciente tiene una gravedad, una sala y un tiempo límite. Atiende primero los casos críticos en rojo, pero no dejes vencer los casos sencillos.',
    tip: 'Elige una tarjeta de la izquierda o toca directamente una sala del hospital 3D.',
  },
  {
    icon: '🧑‍⚕️',
    kicker: 'PASO 2 · FORMA EL EQUIPO',
    title: 'Asigna las especialidades',
    description:
      'Selecciona personal libre en el panel derecho. Cada caso necesita una combinación concreta de médicos, enfermería, cirugía o técnicos.',
    tip: 'El botón Auto forma un equipo válido si hay personal disponible.',
  },
  {
    icon: '💓',
    kicker: 'PASO 3 · ACTÚA',
    title: 'Inicia el tratamiento',
    description:
      'Cuando todos los requisitos estén en verde, pulsa Atender. El equipo caminará hasta la sala y quedará ocupado hasta terminar.',
    tip: 'Los casos complejos dan más puntos, pero bloquean más recursos y durante más tiempo.',
  },
  {
    icon: '⚡',
    kicker: 'PASO 4 · MANEJA EL CAOS',
    title: 'Resuelve eventos del hospital',
    description:
      'Fallas eléctricas, ascensores y visitantes inoportunos aparecerán durante el turno. Resolverlos cuesta dinero; ignorarlos cuesta reputación.',
    tip: 'Mantén una reserva de caja y no gastes todos tus recursos en un solo paciente.',
  },
  {
    icon: '🏆',
    kicker: 'OBJETIVO · SOBREVIVE',
    title: 'Protege la reputación',
    description:
      'Estabiliza pacientes consecutivos para aumentar el combo y la puntuación. El turno termina al llegar a cero el reloj o la reputación.',
    tip: 'Puedes rotar el hospital arrastrando y acercarte con la rueda del ratón.',
  },
]

function freshState(mode: GameMode = 'intro'): GameState {
  return {
    cases: INITIAL_CASES.map((item) => ({ ...item, assignedStaff: [], status: 'waiting', progress: 0 })),
    staff: INITIAL_STAFF.map((item) => ({ ...item })),
    mode,
    timeLeft: 150,
    score: 0,
    cash: 650,
    reputation: 100,
    combo: 1,
    treated: 0,
    missed: 0,
    nextArrival: 9,
    nextEvent: 24,
    event: null,
    lastMessage: 'El turno comienza. Mantén la calma.',
  }
}

function rolesCovered(item: EmergencyCase, staff: StaffMember[]) {
  const assignedRoles = item.assignedStaff
    .map((id) => staff.find((member) => member.id === id)?.role)
    .filter(Boolean) as Role[]
  const remaining = [...assignedRoles]

  return item.requirements.every((role) => {
    const index = remaining.indexOf(role)
    if (index === -1) return false
    remaining.splice(index, 1)
    return true
  })
}

function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === 'START') return freshState('playing')

  if (action.type === 'TOGGLE_PAUSE') {
    if (state.mode === 'playing') return { ...state, mode: 'paused', lastMessage: 'Turno en pausa.' }
    if (state.mode === 'paused') return { ...state, mode: 'playing', lastMessage: '¡De vuelta al caos!' }
    return state
  }

  if (action.type === 'TOGGLE_STAFF') {
    const target = state.cases.find((item) => item.id === action.caseId)
    const member = state.staff.find((item) => item.id === action.staffId)
    if (!target || target.status !== 'waiting' || !member || member.busy) return state

    const alreadyAssigned = target.assignedStaff.includes(member.id)
    const cases = state.cases.map((item) =>
      item.id === target.id
        ? {
            ...item,
            assignedStaff: alreadyAssigned
              ? item.assignedStaff.filter((id) => id !== member.id)
              : [...item.assignedStaff, member.id],
          }
        : {
            ...item,
            assignedStaff: alreadyAssigned ? item.assignedStaff : item.assignedStaff.filter((id) => id !== member.id),
          },
    )
    return { ...state, cases }
  }

  if (action.type === 'AUTO_ASSIGN') {
    const target = state.cases.find((item) => item.id === action.caseId)
    if (!target || target.status !== 'waiting') return state

    const available = state.staff.filter(
      (member) =>
        !member.busy &&
        !state.cases.some((item) => item.id !== target.id && item.assignedStaff.includes(member.id)),
    )
    const chosen: string[] = []
    for (const role of target.requirements) {
      const match = available.find((member) => member.role === role && !chosen.includes(member.id))
      if (match) chosen.push(match.id)
    }

    if (chosen.length !== target.requirements.length) {
      return { ...state, lastMessage: 'No hay suficiente personal libre para ese caso.' }
    }

    return {
      ...state,
      cases: state.cases.map((item) =>
        item.id === target.id
          ? { ...item, assignedStaff: chosen }
          : { ...item, assignedStaff: item.assignedStaff.filter((id) => !chosen.includes(id)) },
      ),
      lastMessage: 'Equipo recomendado listo. Confirma el tratamiento.',
    }
  }

  if (action.type === 'START_TREATMENT') {
    const target = state.cases.find((item) => item.id === action.caseId)
    if (!target || target.status !== 'waiting') return state
    if (!rolesCovered(target, state.staff)) {
      return { ...state, lastMessage: 'Falta cubrir una especialidad requerida.' }
    }

    return {
      ...state,
      cases: state.cases.map((item) => (item.id === target.id ? { ...item, status: 'active' } : item)),
      staff: state.staff.map((member) =>
        target.assignedStaff.includes(member.id)
          ? { ...member, busy: true, assignedTo: target.id, energy: Math.max(10, member.energy - 12) }
          : member,
      ),
      lastMessage: `${target.patient} está en tratamiento. ¡Buen trabajo!`,
    }
  }

  if (action.type === 'RESOLVE_EVENT') {
    if (!state.event) return state
    if (state.cash < state.event.cost) {
      return { ...state, lastMessage: 'No hay presupuesto suficiente. Prioriza los casos.' }
    }
    return {
      ...state,
      cash: state.cash - state.event.cost,
      score: state.score + 90,
      event: null,
      nextEvent: 27 + Math.floor(Math.random() * 12),
      lastMessage: 'Crisis controlada. +90 puntos de gestión.',
    }
  }

  if (action.type !== 'TICK' || state.mode !== 'playing') return state

  const slowImaging = state.event?.title.includes('tomógrafo') ?? false
  const completedIds: string[] = []
  const failedIds: string[] = []
  let scoreGain = 0
  let cashGain = 0
  let completedCount = 0

  const processedCases = state.cases
    .map((item) => {
      if (item.status === 'waiting') {
        const nextDeadline = item.deadline - 1
        if (nextDeadline <= 0) failedIds.push(item.id)
        return { ...item, deadline: nextDeadline }
      }

      const speed = slowImaging && item.roomId === 'imaging' ? 0.5 : 1
      const nextProgress = item.progress + speed
      if (nextProgress >= item.duration) {
        completedIds.push(item.id)
        completedCount += 1
        scoreGain += Math.round(item.reward * (1 + Math.max(0, state.combo - 1) * 0.15))
        cashGain += Math.round(item.reward * 0.45)
      }
      return { ...item, progress: nextProgress }
    })
    .filter((item) => !completedIds.includes(item.id) && !failedIds.includes(item.id))

  const releasedIds = [...completedIds, ...failedIds]
  const staff = state.staff.map((member) =>
    member.assignedTo && releasedIds.includes(member.assignedTo)
      ? { ...member, busy: false, assignedTo: undefined, energy: Math.min(100, member.energy + 5) }
      : member,
  )

  let cases = processedCases
  let nextArrival = state.nextArrival - 1
  let lastMessage = state.lastMessage
  if (nextArrival <= 0) {
    cases = [...cases, createCase()]
    nextArrival = Math.max(6, 11 - Math.floor(state.score / 1800)) + Math.floor(Math.random() * 4)
    lastMessage = '¡Nueva ambulancia! Revisa la cola de emergencias.'
  }
  if (completedCount > 0) lastMessage = `¡Paciente estabilizado! Combo x${Math.min(5, state.combo + completedCount)}.`
  if (failedIds.length > 0) lastMessage = 'Un paciente fue derivado. La reputación cayó.'

  let event = state.event
  let nextEvent = state.nextEvent - 1
  let eventPenalty = 0
  if (event) {
    event = { ...event, expires: event.expires - 1 }
    if (event.expires <= 0) {
      eventPenalty = event.penalty
      event = null
      nextEvent = 22 + Math.floor(Math.random() * 12)
      lastMessage = 'El evento quedó sin resolver y afectó al hospital.'
    }
  } else if (nextEvent <= 0) {
    const template = EVENT_TEMPLATES[Math.floor(Math.random() * EVENT_TEMPLATES.length)]
    event = { ...template, id: `event-${Date.now()}` }
    nextEvent = 999
  }

  const timeLeft = state.timeLeft - 1
  const reputation = Math.max(0, state.reputation - failedIds.length * 16 - eventPenalty)
  const mode: GameMode = timeLeft <= 0 || reputation <= 0 ? 'gameover' : 'playing'

  return {
    ...state,
    cases,
    staff,
    mode,
    timeLeft: Math.max(0, timeLeft),
    score: state.score + scoreGain,
    cash: state.cash + cashGain,
    reputation,
    combo: failedIds.length ? 1 : Math.min(5, state.combo + completedCount),
    treated: state.treated + completedCount,
    missed: state.missed + failedIds.length,
    nextArrival,
    nextEvent,
    event,
    lastMessage,
  }
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

function severityLabel(severity: number) {
  if (severity === 3) return 'CRÍTICO'
  if (severity === 2) return 'URGENTE'
  return 'ESTABLE'
}

function GameApp() {
  const [game, dispatch] = useReducer(gameReducer, undefined, () => freshState())
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(game.cases[0]?.id ?? null)
  const [selectedRoom, setSelectedRoom] = useState<RoomId | null>(null)
  const [soundOn, setSoundOn] = useState(true)
  const [tutorialOpen, setTutorialOpen] = useState(false)
  const [tutorialStep, setTutorialStep] = useState(0)
  const [tutorialPausedGame, setTutorialPausedGame] = useState(false)

  const selectedCase = game.cases.find((item) => item.id === selectedCaseId) ?? null
  const visibleCases = useMemo(
    () => game.cases.filter((item) => !selectedRoom || item.roomId === selectedRoom),
    [game.cases, selectedRoom],
  )
  const busyCount = game.staff.filter((member) => member.busy).length

  useEffect(() => {
    if (game.mode !== 'playing') return
    const timer = window.setInterval(() => dispatch({ type: 'TICK' }), 1000)
    return () => window.clearInterval(timer)
  }, [game.mode])

  const handleRoomClick = (roomId: RoomId) => {
    setSelectedRoom((current) => (current === roomId ? null : roomId))
    const firstCase = game.cases.find((item) => item.roomId === roomId)
    if (firstCase) setSelectedCaseId(firstCase.id)
  }

  const startGame = () => {
    dispatch({ type: 'START' })
    setSelectedRoom(null)
    setSelectedCaseId(null)
  }

  const openTutorial = () => {
    const shouldPause = game.mode === 'playing'
    if (shouldPause) dispatch({ type: 'TOGGLE_PAUSE' })
    setTutorialPausedGame(shouldPause)
    setTutorialStep(0)
    setTutorialOpen(true)
  }

  const closeTutorial = () => {
    if (tutorialPausedGame) dispatch({ type: 'TOGGLE_PAUSE' })
    setTutorialPausedGame(false)
    setTutorialOpen(false)
  }

  return (
    <TooltipProvider>
      <main className="game-shell">
        <div className="scene-layer" aria-label="Vista isométrica 3D del hospital">
          <HospitalScene
            cases={game.cases}
            staff={game.staff}
            selectedRoom={selectedRoom}
            onRoomClick={handleRoomClick}
            paused={game.mode !== 'playing'}
          />
        </div>

        <div className="ambient-grid" />
        <div className="vignette" />

        <header className="hud-header glass-panel">
          <div className="brand-lockup">
            <div className="brand-mark">
              <HeartPulse size={22} strokeWidth={2.6} />
            </div>
            <div>
              <h1>CRAZY MEDICS</h1>
              <p>GUARDIA NOCTURNA · TURNO 07</p>
            </div>
          </div>

          <div className="hud-stats">
            <div className="hud-stat">
              <Star size={16} />
              <span>PUNTOS</span>
              <strong>{game.score.toLocaleString('es-AR')}</strong>
            </div>
            <div className="hud-stat reputation-stat">
              <Activity size={16} />
              <span>REPUTACIÓN</span>
              <strong>{game.reputation}%</strong>
              <Progress value={game.reputation} className="reputation-bar" />
            </div>
            <div className="hud-stat">
              <Banknote size={16} />
              <span>CAJA</span>
              <strong>${game.cash}</strong>
            </div>
            <div className={`timer-block ${game.timeLeft < 30 ? 'danger' : ''}`}>
              <Clock3 size={18} />
              <span>FIN DE TURNO</span>
              <strong>{formatTime(game.timeLeft)}</strong>
            </div>
          </div>

          <div className="header-actions">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={openTutorial}
              aria-label="Abrir tutorial"
              title="Cómo jugar"
            >
              <HelpCircle />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSoundOn((value) => !value)}
              aria-label={soundOn ? 'Silenciar' : 'Activar sonido'}
              title={soundOn ? 'Silenciar' : 'Activar sonido'}
            >
              {soundOn ? <Volume2 /> : <VolumeX />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
              disabled={game.mode === 'intro' || game.mode === 'gameover'}
              aria-label={game.mode === 'paused' ? 'Continuar' : 'Pausar'}
              title={game.mode === 'paused' ? 'Continuar' : 'Pausar'}
            >
              {game.mode === 'paused' ? <CirclePlay /> : <CirclePause />}
            </Button>
          </div>
        </header>

        <aside className="left-panel glass-panel">
          <div className="panel-title-row">
            <div>
              <div className="eyebrow"><span className="live-dot" /> EMERGENCIAS EN VIVO</div>
              <h2>Cola de atención</h2>
            </div>
            <Badge variant="outline">{game.cases.length} casos</Badge>
          </div>

          <div className="room-filter">
            <button type="button" className={!selectedRoom ? 'active' : ''} onClick={() => setSelectedRoom(null)}>
              Todas
            </button>
            {ROOMS.map((room) => (
              <button
                type="button"
                key={room.id}
                className={selectedRoom === room.id ? 'active' : ''}
                onClick={() => handleRoomClick(room.id)}
              >
                {room.label}
              </button>
            ))}
          </div>

          <div className="case-list">
            {visibleCases.length === 0 ? (
              <div className="empty-queue">
                <Sparkles size={26} />
                <strong>¡Sala despejada!</strong>
                <span>Disfruta los próximos 3 segundos.</span>
              </div>
            ) : (
              visibleCases.map((item) => {
                const room = ROOMS.find((candidate) => candidate.id === item.roomId)!
                const urgency = Math.max(0, (item.deadline / (item.severity === 3 ? 32 : 48)) * 100)
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`case-card severity-${item.severity} ${selectedCaseId === item.id ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedCaseId(item.id)
                      setSelectedRoom(item.roomId)
                    }}
                  >
                    <div className="case-icon">{item.emoji}</div>
                    <div className="case-copy">
                      <div className="case-topline">
                        <strong>{item.patient}</strong>
                        <span>{item.status === 'active' ? 'EN CURSO' : severityLabel(item.severity)}</span>
                      </div>
                      <p>{item.condition}</p>
                      <div className="case-meta">
                        <span style={{ color: room.color }}>{room.label}</span>
                        <span>·</span>
                        <span>{item.requirements.map((role) => ROLE_META[role].icon).join(' ')}</span>
                      </div>
                      <div className="case-progress">
                        <span
                          style={{
                            width: `${item.status === 'active' ? (item.progress / item.duration) * 100 : urgency}%`,
                            background: item.status === 'active' ? room.color : undefined,
                          }}
                        />
                      </div>
                    </div>
                    <div className="case-time">
                      {item.status === 'active'
                        ? `${Math.max(0, Math.ceil(item.duration - item.progress))}s`
                        : `${item.deadline}s`}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        <aside className="right-panel glass-panel">
          <div className="panel-title-row">
            <div>
              <div className="eyebrow"><UsersRound size={13} /> EQUIPO DE GUARDIA</div>
              <h2>Recursos</h2>
            </div>
            <Badge variant="outline">{game.staff.length - busyCount} libres</Badge>
          </div>

          <div className="staff-list">
            {game.staff.map((member) => {
              const isSelected = selectedCase?.assignedStaff.includes(member.id) ?? false
              return (
                <button
                  type="button"
                  key={member.id}
                  className={`staff-card ${member.busy ? 'busy' : ''} ${isSelected ? 'selected' : ''}`}
                  onClick={() =>
                    selectedCase &&
                    dispatch({ type: 'TOGGLE_STAFF', caseId: selectedCase.id, staffId: member.id })
                  }
                  disabled={member.busy || !selectedCase || selectedCase.status === 'active'}
                >
                  <span className="avatar" style={{ '--staff-color': member.color } as CSSProperties}>
                    {member.shortName.charAt(0)}
                    <i>{ROLE_META[member.role].icon}</i>
                  </span>
                  <span className="staff-copy">
                    <strong>{member.shortName}</strong>
                    <small>{ROLE_META[member.role].label}</small>
                  </span>
                  <span className={`status-pill ${member.busy ? 'busy' : isSelected ? 'ready' : ''}`}>
                    {member.busy ? 'OCUPADO' : isSelected ? 'LISTO' : 'LIBRE'}
                  </span>
                </button>
              )
            })}
          </div>

          {selectedCase ? (
            <div className="assignment-box">
              <div className="assignment-heading">
                <span>{selectedCase.emoji}</span>
                <div>
                  <small>ASIGNACIÓN ACTIVA</small>
                  <strong>{selectedCase.condition}</strong>
                </div>
              </div>
              <div className="requirements">
                {selectedCase.requirements.map((role, index) => {
                  const assignedForRole = selectedCase.assignedStaff.some(
                    (id) => game.staff.find((member) => member.id === id)?.role === role,
                  )
                  return (
                    <span key={`${role}-${index}`} className={assignedForRole ? 'covered' : ''}>
                      {ROLE_META[role].icon} {ROLE_META[role].label}
                    </span>
                  )
                })}
              </div>
              {selectedCase.status === 'waiting' ? (
                <div className="assignment-actions">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => dispatch({ type: 'AUTO_ASSIGN', caseId: selectedCase.id })}
                  >
                    <Zap /> Auto
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="treat-button"
                    disabled={!rolesCovered(selectedCase, game.staff)}
                    onClick={() => dispatch({ type: 'START_TREATMENT', caseId: selectedCase.id })}
                  >
                    <HeartPulse /> Atender
                  </Button>
                </div>
              ) : (
                <div className="treatment-status">
                  <span>TRATAMIENTO EN CURSO</span>
                  <Progress value={(selectedCase.progress / selectedCase.duration) * 100} />
                </div>
              )}
            </div>
          ) : (
            <div className="assignment-placeholder">
              <Ambulance size={26} />
              <span>Selecciona una emergencia para formar un equipo.</span>
            </div>
          )}
        </aside>

        <div className="bottom-status glass-panel">
          <div className="combo-badge"><Bolt size={16} /> COMBO x{game.combo}</div>
          <p>{game.lastMessage}</p>
          <div className="shift-stats">
            <span><strong>{game.treated}</strong> tratados</span>
            <span><strong>{game.missed}</strong> derivados</span>
          </div>
        </div>

        {game.event && game.mode === 'playing' && (
          <section className="event-card" role="alert">
            <div className="event-icon">{game.event.icon}</div>
            <div className="event-copy">
              <div className="eyebrow"><ShieldAlert size={13} /> EVENTO DE HOSPITAL</div>
              <h3>{game.event.title}</h3>
              <p>{game.event.description}</p>
              <div className="event-actions">
                <Button type="button" size="sm" onClick={() => dispatch({ type: 'RESOLVE_EVENT' })}>
                  {game.event.actionLabel} · ${game.event.cost}
                </Button>
                <span>{game.event.expires}s para decidir</span>
              </div>
            </div>
          </section>
        )}

        {(game.mode === 'intro' || game.mode === 'gameover') && (
          <section className="game-overlay">
            <div className="intro-card glass-panel">
              <div className="intro-logo">
                <HeartPulse size={40} />
              </div>
              {game.mode === 'intro' ? (
                <>
                  <Badge>SIMULADOR DE CAOS HOSPITALARIO</Badge>
                  <h2>La guardia te necesita.</h2>
                  <p>
                    Forma equipos, atiende emergencias y evita que el hospital se convierta en un episodio
                    médico muy, muy cuestionable.
                  </p>
                  <div className="how-to-play">
                    <div><span>1</span><strong>Elige</strong><small>una emergencia</small></div>
                    <div><span>2</span><strong>Asigna</strong><small>el personal correcto</small></div>
                    <div><span>3</span><strong>Atiende</strong><small>antes del límite</small></div>
                  </div>
                  <Button type="button" size="lg" className="start-button" onClick={startGame}>
                    <CirclePlay /> EMPEZAR EL TURNO
                  </Button>
                  <Button type="button" variant="ghost" className="tutorial-link" onClick={openTutorial}>
                    <HelpCircle /> Ver tutorial completo
                  </Button>
                  <small className="intro-hint">Arrastra para rotar · rueda para acercar · toca las salas</small>
                </>
              ) : (
                <>
                  <Badge variant="outline">TURNO FINALIZADO</Badge>
                  <h2>{game.reputation > 0 ? '¡Sobreviviste a la guardia!' : 'El caos ganó esta vez.'}</h2>
                  <p>
                    {game.reputation > 0
                      ? 'El café está frío, pero el hospital sigue en pie. Eso cuenta como victoria.'
                      : 'Respira, reorganiza al equipo y vuelve a intentarlo.'}
                  </p>
                  <div className="results-grid">
                    <div><span>PUNTUACIÓN</span><strong>{game.score.toLocaleString('es-AR')}</strong></div>
                    <div><span>PACIENTES</span><strong>{game.treated}</strong></div>
                    <div><span>REPUTACIÓN</span><strong>{game.reputation}%</strong></div>
                  </div>
                  <Button type="button" size="lg" className="start-button" onClick={startGame}>
                    <RotateCcw /> JUGAR OTRA VEZ
                  </Button>
                </>
              )}
            </div>
          </section>
        )}

        {game.mode === 'paused' && (
          <section className="pause-overlay">
            <div className="pause-card glass-panel">
              <CirclePause size={42} />
              <h2>Turno en pausa</h2>
              <p>El hospital respira. Por ahora.</p>
              <Button type="button" onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}>
                <CirclePlay /> Continuar
              </Button>
            </div>
          </section>
        )}

        {tutorialOpen && (
          <section className="tutorial-overlay" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
            <div className="tutorial-card glass-panel">
              <div className="tutorial-progress" aria-label={`Paso ${tutorialStep + 1} de ${TUTORIAL_STEPS.length}`}>
                {TUTORIAL_STEPS.map((step, index) => (
                  <span key={step.title} className={index <= tutorialStep ? 'active' : ''} />
                ))}
              </div>
              <button type="button" className="tutorial-close" onClick={closeTutorial} aria-label="Cerrar tutorial">
                ×
              </button>
              <div className="tutorial-visual" aria-hidden="true">
                <span>{TUTORIAL_STEPS[tutorialStep].icon}</span>
                <i>{tutorialStep + 1}</i>
              </div>
              <div className="eyebrow">{TUTORIAL_STEPS[tutorialStep].kicker}</div>
              <h2 id="tutorial-title">{TUTORIAL_STEPS[tutorialStep].title}</h2>
              <p>{TUTORIAL_STEPS[tutorialStep].description}</p>
              <div className="tutorial-tip">
                <Sparkles size={16} />
                <span>{TUTORIAL_STEPS[tutorialStep].tip}</span>
              </div>
              <div className="tutorial-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={tutorialStep === 0}
                  onClick={() => setTutorialStep((step) => Math.max(0, step - 1))}
                >
                  <ArrowLeft /> Anterior
                </Button>
                {tutorialStep < TUTORIAL_STEPS.length - 1 ? (
                  <Button
                    type="button"
                    onClick={() => setTutorialStep((step) => Math.min(TUTORIAL_STEPS.length - 1, step + 1))}
                  >
                    Siguiente <ArrowRight />
                  </Button>
                ) : (
                  <Button type="button" className="treat-button" onClick={closeTutorial}>
                    <HeartPulse /> ¡Entendido!
                  </Button>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </TooltipProvider>
  )
}

export default GameApp
