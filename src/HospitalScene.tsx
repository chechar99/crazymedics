import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Float, OrbitControls, RoundedBox, Text } from '@react-three/drei'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { EmergencyCase, HospitalRoom, RoomId, StaffMember } from './game-data'
import { ROOMS, ROLE_META } from './game-data'

type SceneProps = {
  cases: EmergencyCase[]
  staff: StaffMember[]
  selectedRoom: RoomId | null
  onRoomClick: (room: RoomId) => void
  paused: boolean
}

function FloorTile({ position, color = '#162941' }: { position: [number, number, number]; color?: string }) {
  return (
    <RoundedBox args={[1.42, 0.12, 1.42]} radius={0.08} smoothness={3} position={position} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.82} />
    </RoundedBox>
  )
}

function Bed({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[1.5, 0.22, 0.72]} radius={0.12} position={[0, 0.43, 0]} castShadow>
        <meshStandardMaterial color="#dbeafe" roughness={0.65} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.16, 0.62]} radius={0.1} position={[-0.48, 0.6, 0]} castShadow>
        <meshStandardMaterial color="#f8fafc" />
      </RoundedBox>
      {[-0.55, 0.55].map((x) =>
        [-0.24, 0.24].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.18, z]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.38, 8]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        )),
      )}
    </group>
  )
}

function Scanner({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.88, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.68, 0.2, 16, 32]} />
        <meshStandardMaterial color="#c4b5fd" roughness={0.45} metalness={0.12} />
      </mesh>
      <RoundedBox args={[1.65, 0.18, 0.55]} radius={0.08} position={[0, 0.4, 0.25]} castShadow>
        <meshStandardMaterial color="#eef2ff" />
      </RoundedBox>
    </group>
  )
}

function Room({
  room,
  activeCases,
  selected,
  onClick,
}: {
  room: HospitalRoom
  activeCases: number
  selected: boolean
  onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const [x, , z] = room.position
  const [width, depth] = room.size
  const glow = selected || hovered

  return (
    <group position={[x, 0, z]}>
      <RoundedBox
        args={[width, 0.3, depth]}
        radius={0.14}
        position={[0, 0.05, 0]}
        receiveShadow
        onClick={(event) => {
          event.stopPropagation()
          onClick()
        }}
        onPointerOver={(event) => {
          event.stopPropagation()
          setHovered(true)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHovered(false)
          document.body.style.cursor = 'default'
        }}
      >
        <meshStandardMaterial
          color={glow ? room.color : '#1c3450'}
          emissive={room.color}
          emissiveIntensity={glow ? 0.18 : 0.025}
          roughness={0.76}
        />
      </RoundedBox>

      <mesh position={[0, 0.82, -depth / 2 + 0.12]} castShadow>
        <boxGeometry args={[width, 1.55, 0.18]} />
        <meshStandardMaterial color="#29465f" roughness={0.8} />
      </mesh>
      <mesh position={[-width / 2 + 0.12, 0.82, 0]} castShadow>
        <boxGeometry args={[0.18, 1.55, depth]} />
        <meshStandardMaterial color="#29465f" roughness={0.8} />
      </mesh>

      <Text
        position={[0, 0.2, depth / 2 - 0.42]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.32}
        color={room.color}
        anchorX="center"
        anchorY="middle"
      >
        {room.shortLabel}
      </Text>

      {activeCases > 0 && (
        <Float speed={3} rotationIntensity={0} floatIntensity={0.18}>
          <group position={[width / 2 - 0.45, 1.75, depth / 2 - 0.4]}>
            <mesh>
              <sphereGeometry args={[0.28, 20, 20]} />
              <meshStandardMaterial color="#fb7185" emissive="#fb7185" emissiveIntensity={0.45} />
            </mesh>
            <Text position={[0, 0, 0.29]} fontSize={0.25} color="white" anchorX="center" anchorY="middle">
              {String(activeCases)}
            </Text>
          </group>
        </Float>
      )}

      {room.id === 'imaging' ? (
        <Scanner position={[0.2, 0, -0.15]} />
      ) : (
        <>
          <Bed position={[-0.45, 0, -0.15]} rotation={Math.PI / 2} />
          {(room.id === 'trauma' || room.id === 'surgery') && (
            <Bed position={[1.25, 0, -0.15]} rotation={Math.PI / 2} />
          )}
        </>
      )}
    </group>
  )
}

function StaffAvatar({
  member,
  target,
  index,
  paused,
}: {
  member: StaffMember
  target: [number, number, number]
  index: number
  paused: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const initialAngle = (index / 6) * Math.PI * 2
  const initial = useMemo<[number, number, number]>(
    () => [Math.cos(initialAngle) * 1.25, 0, Math.sin(initialAngle) * 1.25],
    [initialAngle],
  )

  useFrame((state, delta) => {
    if (!ref.current) return
    const speed = paused ? 0 : Math.min(delta * 2.8, 1)
    ref.current.position.x = THREE.MathUtils.lerp(ref.current.position.x, target[0], speed)
    ref.current.position.z = THREE.MathUtils.lerp(ref.current.position.z, target[2], speed)
    ref.current.position.y = paused ? 0 : Math.sin(state.clock.elapsedTime * 4 + index) * 0.025
  })

  return (
    <group ref={ref} position={initial}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.42, 8, 12]} />
        <meshStandardMaterial color={member.color} roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.03, 0]} castShadow>
        <sphereGeometry args={[0.22, 18, 18]} />
        <meshStandardMaterial color="#f1c7a5" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.22, -0.02]} castShadow>
        <sphereGeometry args={[0.23, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#18243a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.65, 0.195]}>
        <planeGeometry args={[0.22, 0.22]} />
        <meshBasicMaterial color="white" />
      </mesh>
      <Text position={[0, 0.65, 0.202]} fontSize={0.12} color={member.color} anchorX="center" anchorY="middle">
        {ROLE_META[member.role].icon}
      </Text>
      <Text
        position={[0, 1.52, 0]}
        fontSize={0.2}
        color={member.busy ? '#f8fafc' : '#94a3b8'}
        anchorX="center"
        anchorY="middle"
      >
        {member.shortName}
      </Text>
    </group>
  )
}

function WaitingPatient({ item, index }: { item: EmergencyCase; index: number }) {
  const room = ROOMS.find((candidate) => candidate.id === item.roomId) ?? ROOMS[0]
  const offset = (index % 3) * 0.6 - 0.6

  return (
    <Float speed={2 + item.severity * 0.3} rotationIntensity={0.04} floatIntensity={0.1}>
      <group position={[room.position[0] + offset, 0.05, room.position[2] + room.size[1] / 2 + 0.55]}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <capsuleGeometry args={[0.17, 0.28, 6, 10]} />
          <meshStandardMaterial color={item.severity === 3 ? '#fb7185' : '#fbbf24'} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.75, 0]} castShadow>
          <sphereGeometry args={[0.18, 14, 14]} />
          <meshStandardMaterial color="#dba985" />
        </mesh>
        <Text position={[0, 1.13, 0]} fontSize={0.22} color="#f8fafc" anchorX="center" anchorY="middle">
          {item.emoji}
        </Text>
      </group>
    </Float>
  )
}

function Ambulance() {
  const ref = useRef<THREE.Group>(null)

  useFrame((state) => {
    if (!ref.current) return
    ref.current.position.z = Math.sin(state.clock.elapsedTime * 0.24) * 1.4 + 7
  })

  return (
    <group ref={ref} position={[6.3, 0.1, 7]} rotation={[0, Math.PI / 2, 0]}>
      <RoundedBox args={[2.2, 1.05, 1.15]} radius={0.18} position={[0, 0.65, 0]} castShadow>
        <meshStandardMaterial color="#f8fafc" />
      </RoundedBox>
      <RoundedBox args={[0.75, 0.84, 1.12]} radius={0.16} position={[-1.03, 0.52, 0]} castShadow>
        <meshStandardMaterial color="#ef4444" />
      </RoundedBox>
      {[-0.72, 0.72].map((x) =>
        [-0.58, 0.58].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.2, z]}>
            <cylinderGeometry args={[0.19, 0.19, 0.1, 14]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        )),
      )}
      <mesh position={[0.25, 1.25, 0]}>
        <boxGeometry args={[0.45, 0.12, 0.18]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.5} />
      </mesh>
    </group>
  )
}

function HospitalWorld({ cases, staff, selectedRoom, onRoomClick, paused }: SceneProps) {
  const roomTargets = useMemo(
    () =>
      new Map(
        ROOMS.map((room) => [
          room.id,
          [room.position[0], 0, room.position[2]] as [number, number, number],
        ]),
      ),
    [],
  )

  return (
    <>
      <color attach="background" args={['#07111f']} />
      <fog attach="fog" args={['#07111f', 18, 34]} />
      <ambientLight intensity={0.7} color="#b9ddff" />
      <directionalLight
        position={[8, 15, 9]}
        intensity={2.2}
        color="#fff4dd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
      />
      <pointLight position={[-7, 5, 7]} intensity={18} distance={14} color="#22d3ee" />
      <pointLight position={[7, 4, -5]} intensity={14} distance={12} color="#f43f5e" />

      <group rotation={[0, -0.02, 0]}>
        {Array.from({ length: 11 }).map((_, xIndex) =>
          Array.from({ length: 9 }).map((__, zIndex) => (
            <FloorTile
              key={`${xIndex}-${zIndex}`}
              position={[xIndex * 1.48 - 7.4, -0.15, zIndex * 1.48 - 5.3]}
              color={(xIndex + zIndex) % 2 === 0 ? '#13283e' : '#102338'}
            />
          )),
        )}

        {ROOMS.map((room) => (
          <Room
            key={room.id}
            room={room}
            activeCases={cases.filter((item) => item.roomId === room.id).length}
            selected={selectedRoom === room.id}
            onClick={() => onRoomClick(room.id)}
          />
        ))}

        {cases
          .filter((item) => item.status === 'waiting')
          .map((item, index) => (
            <WaitingPatient key={item.id} item={item} index={index} />
          ))}

        {staff.map((member, index) => {
          const assignedCase = cases.find((item) => item.id === member.assignedTo)
          const roomTarget = assignedCase ? roomTargets.get(assignedCase.roomId) : undefined
          const angle = (index / staff.length) * Math.PI * 2
          const idleTarget: [number, number, number] = [Math.cos(angle) * 1.15, 0, Math.sin(angle) * 0.8]
          const target: [number, number, number] = roomTarget
            ? [roomTarget[0] + (index % 2 ? 0.42 : -0.42), 0, roomTarget[2] + 0.1]
            : idleTarget

          return <StaffAvatar key={member.id} member={member} target={target} index={index} paused={paused} />
        })}

        <Ambulance />
        <ContactShadows position={[0, -0.1, 0]} opacity={0.5} scale={26} blur={2.6} far={8} />
      </group>

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.55}
        minAzimuthAngle={-Math.PI / 4}
        maxAzimuthAngle={Math.PI / 4}
        minZoom={35}
        maxZoom={64}
        target={[0, 0, 0.5]}
      />
    </>
  )
}

export function HospitalScene(props: SceneProps) {
  return (
    <Canvas
      orthographic
      shadows
      dpr={[1, 1.65]}
      camera={{ position: [12, 15, 15], zoom: 48, near: 0.1, far: 100 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <HospitalWorld {...props} />
    </Canvas>
  )
}
