export type Role = 'doctor' | 'nurse' | 'surgeon' | 'tech'
export type RoomId = 'triage' | 'trauma' | 'imaging' | 'surgery'
export type CaseStatus = 'waiting' | 'active'

export type StaffMember = {
  id: string
  name: string
  shortName: string
  role: Role
  color: string
  busy: boolean
  assignedTo?: string
  energy: number
}

export type EmergencyCase = {
  id: string
  patient: string
  condition: string
  emoji: string
  roomId: RoomId
  severity: 1 | 2 | 3
  requirements: Role[]
  assignedStaff: string[]
  status: CaseStatus
  deadline: number
  duration: number
  progress: number
  reward: number
}

export type HospitalRoom = {
  id: RoomId
  label: string
  shortLabel: string
  color: string
  position: [number, number, number]
  size: [number, number]
}

export const ROLE_META: Record<Role, { label: string; icon: string }> = {
  doctor: { label: 'Médico', icon: '✚' },
  nurse: { label: 'Enfermería', icon: '♥' },
  surgeon: { label: 'Cirujano', icon: '✦' },
  tech: { label: 'Técnico', icon: '⌁' },
}

export const ROOMS: HospitalRoom[] = [
  {
    id: 'triage',
    label: 'Triaje',
    shortLabel: 'TRIAGE',
    color: '#67e8f9',
    position: [-4.25, 0, 3.2],
    size: [4.5, 3.4],
  },
  {
    id: 'trauma',
    label: 'Trauma',
    shortLabel: 'TRAUMA',
    color: '#fb7185',
    position: [3.7, 0, 3.2],
    size: [5.1, 3.4],
  },
  {
    id: 'imaging',
    label: 'Diagnóstico',
    shortLabel: 'SCAN',
    color: '#a78bfa',
    position: [-4.25, 0, -2.35],
    size: [4.5, 3.8],
  },
  {
    id: 'surgery',
    label: 'Quirófano',
    shortLabel: 'SURGERY',
    color: '#34d399',
    position: [3.7, 0, -2.35],
    size: [5.1, 3.8],
  },
]

export const INITIAL_STAFF: StaffMember[] = [
  { id: 'maya', name: 'Dra. Maya Chen', shortName: 'Maya', role: 'doctor', color: '#38bdf8', busy: false, energy: 100 },
  { id: 'leo', name: 'Dr. Leo Park', shortName: 'Leo', role: 'doctor', color: '#0ea5e9', busy: false, energy: 100 },
  { id: 'ines', name: 'Enf. Inés Soto', shortName: 'Inés', role: 'nurse', color: '#fb7185', busy: false, energy: 100 },
  { id: 'omar', name: 'Enf. Omar Ruiz', shortName: 'Omar', role: 'nurse', color: '#f43f5e', busy: false, energy: 100 },
  { id: 'vale', name: 'Dra. Vale Cruz', shortName: 'Vale', role: 'surgeon', color: '#34d399', busy: false, energy: 100 },
  { id: 'nico', name: 'Tec. Nico Rey', shortName: 'Nico', role: 'tech', color: '#a78bfa', busy: false, energy: 100 },
]

const PATIENTS = ['Alex', 'Sam', 'Jordan', 'Mika', 'Noa', 'Robin', 'Dani', 'Cris', 'Taylor', 'Ari']

const CASE_TEMPLATES: Omit<EmergencyCase, 'id' | 'patient' | 'assignedStaff' | 'status' | 'progress'>[] = [
  {
    condition: 'Corte profundo',
    emoji: '🩹',
    roomId: 'triage',
    severity: 1,
    requirements: ['nurse'],
    deadline: 34,
    duration: 10,
    reward: 140,
  },
  {
    condition: 'Crisis asmática',
    emoji: '🫁',
    roomId: 'triage',
    severity: 2,
    requirements: ['doctor', 'nurse'],
    deadline: 38,
    duration: 15,
    reward: 260,
  },
  {
    condition: 'Trauma múltiple',
    emoji: '🚨',
    roomId: 'trauma',
    severity: 3,
    requirements: ['doctor', 'nurse'],
    deadline: 28,
    duration: 18,
    reward: 420,
  },
  {
    condition: 'Fractura compleja',
    emoji: '🦴',
    roomId: 'imaging',
    severity: 2,
    requirements: ['doctor', 'tech'],
    deadline: 42,
    duration: 17,
    reward: 320,
  },
  {
    condition: 'Hemorragia interna',
    emoji: '🩸',
    roomId: 'surgery',
    severity: 3,
    requirements: ['surgeon', 'nurse'],
    deadline: 32,
    duration: 22,
    reward: 520,
  },
  {
    condition: 'Objeto misterioso',
    emoji: '🛸',
    roomId: 'imaging',
    severity: 1,
    requirements: ['tech'],
    deadline: 48,
    duration: 12,
    reward: 190,
  },
]

let caseCounter = 0

export function createCase(forcedIndex?: number): EmergencyCase {
  const index = forcedIndex ?? Math.floor(Math.random() * CASE_TEMPLATES.length)
  const template = CASE_TEMPLATES[index]
  caseCounter += 1

  return {
    ...template,
    id: `case-${Date.now()}-${caseCounter}`,
    patient: PATIENTS[Math.floor(Math.random() * PATIENTS.length)],
    assignedStaff: [],
    status: 'waiting',
    progress: 0,
  }
}

export const INITIAL_CASES = [createCase(0), createCase(2), createCase(5)]
