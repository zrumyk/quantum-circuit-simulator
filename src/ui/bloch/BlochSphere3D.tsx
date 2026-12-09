import { Canvas, useThree } from '@react-three/fiber'
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { BufferGeometry, CanvasTexture, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import { useSettings } from '../../state/settings'

/**
 * A 3D Bloch sphere drawn with React Three Fiber. Rendered on demand (`frameloop="demand"`): a
 * frame is drawn only when the vector or the view changes (prop updates invalidate the frame). Turned by dragging or with the arrow
 * keys. Loaded lazily, so three.js is only downloaded when a sphere is shown.
 *
 * Physics axes map to three.js axes as x → +z (towards the viewer), y → +x (right), z → +y (up).
 */

interface Colors {
  readonly ink: string
  readonly muted: string
  readonly line: string
  readonly accent: string
}

/** Reads theme colours from hidden elements, since the tokens use light-dark(). */
function useThemeColors(probe: React.RefObject<HTMLSpanElement | null>): Colors | null {
  const theme = useSettings((s) => s.theme)
  const [colors, setColors] = useState<Colors | null>(null)
  useLayoutEffect(() => {
    const read = () => {
      const root = probe.current
      if (!root) return
      const color = (k: number) => getComputedStyle(root.children[k] as Element).color
      setColors({ ink: color(0), muted: color(1), line: color(2), accent: color(3) })
    }
    read()
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', read)
    return () => media.removeEventListener('change', read)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- re-read when the theme changes
  }, [probe, theme])
  return colors
}

const toThree = (x: number, y: number, z: number) => new Vector3(y, z, x)

function circlePoints(axis: 'xy' | 'xz' | 'yz', segments = 96): Vector3[] {
  return Array.from({ length: segments + 1 }, (_, k) => {
    const a = (k / segments) * 2 * Math.PI
    const [u, v] = [Math.cos(a), Math.sin(a)]
    if (axis === 'xy') return toThree(u, v, 0)
    if (axis === 'xz') return toThree(u, 0, v)
    return toThree(0, u, v)
  })
}

function Line({
  points,
  color,
  opacity = 1,
}: {
  points: Vector3[]
  color: string
  opacity?: number
}) {
  const geometry = useMemo(() => new BufferGeometry().setFromPoints(points), [points])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <line>
      <primitive object={geometry} attach="geometry" />
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </line>
  )
}

/** A text label as a sprite, from a canvas texture. */
function Label({ text, position, color }: { text: string; position: Vector3; color: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 64
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = color
      context.font = '36px ui-monospace, monospace'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(text, 64, 32)
    }
    const result = new CanvasTexture(canvas)
    result.colorSpace = SRGBColorSpace
    return result
  }, [text, color])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={position} scale={[0.36, 0.18, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  )
}

const UP = new Vector3(0, 1, 0)

/** The state vector as a shaft and a cone, shortened by entanglement. */
function Arrow({ vector, color }: { vector: Vector3; color: string }) {
  const length = Math.min(1, vector.length())
  const quaternion = useMemo(() => {
    const q = new Quaternion()
    if (length > 1e-6) q.setFromUnitVectors(UP, vector.clone().normalize())
    return q
  }, [vector, length])
  if (length < 0.02) {
    return (
      <mesh>
        <sphereGeometry args={[0.04, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
    )
  }
  const head = Math.min(0.14, length * 0.5)
  const shaft = length - head
  return (
    <group quaternion={quaternion}>
      <mesh position={[0, shaft / 2, 0]}>
        <cylinderGeometry args={[0.018, 0.018, shaft, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, shaft + head / 2, 0]}>
        <coneGeometry args={[0.055, head, 20]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  )
}

/** Places the camera on a sphere around the origin; redraws on change. */
function CameraRig({ azimuth, polar }: { azimuth: number; polar: number }) {
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const distance = 4.7
    camera.position.set(
      distance * Math.sin(polar) * Math.sin(azimuth),
      distance * Math.cos(polar),
      distance * Math.sin(polar) * Math.cos(azimuth),
    )
    camera.lookAt(0, 0, 0)
    invalidate()
  }, [camera, invalidate, azimuth, polar])
  return null
}

const ROTATE_STEP = Math.PI / 24
const POLAR_MIN = 0.15
const POLAR_MAX = Math.PI - 0.15

export default function BlochSphere3D({
  x,
  y,
  z,
  label,
  hint,
  size = 220,
}: {
  x: number
  y: number
  z: number
  /** Accessible name: the qubit and its numbers. */
  label: string
  /** How to turn the sphere. */
  hint: string
  size?: number
}) {
  const probe = useRef<HTMLSpanElement>(null)
  const colors = useThemeColors(probe)
  // Start slightly from the front-right and above, so all three axes are visible.
  const [azimuth, setAzimuth] = useState(Math.PI / 5)
  const [polar, setPolar] = useState(Math.PI / 2.6)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const vector = useMemo(() => toThree(x, y, z), [x, y, z])
  const circles = useMemo(
    () => ({ equator: circlePoints('xy'), xz: circlePoints('xz'), yz: circlePoints('yz') }),
    [],
  )
  const axes = useMemo(
    () => ({
      x: [toThree(-1.15, 0, 0), toThree(1.15, 0, 0)],
      y: [toThree(0, -1.15, 0), toThree(0, 1.15, 0)],
      z: [toThree(0, 0, -1.15), toThree(0, 0, 1.15)],
    }),
    [],
  )

  const turn = (dAzimuth: number, dPolar: number) => {
    setAzimuth((a) => a + dAzimuth)
    setPolar((p) => Math.min(POLAR_MAX, Math.max(POLAR_MIN, p + dPolar)))
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-ROTATE_STEP, 0],
      ArrowRight: [ROTATE_STEP, 0],
      ArrowUp: [0, -ROTATE_STEP],
      ArrowDown: [0, ROTATE_STEP],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    turn(...move)
  }

  const onPointerDown = (event: PointerEvent) => {
    drag.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current) return
    const dx = event.clientX - drag.current.x
    const dy = event.clientY - drag.current.y
    drag.current = { x: event.clientX, y: event.clientY }
    turn(-dx * 0.01, -dy * 0.01)
  }
  const onPointerUp = () => {
    drag.current = null
  }

  return (
    // The application role hands the arrow keys to the sphere, which turns the view with them.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      role="application"
      aria-roledescription="3D"
      aria-label={label}
      title={hint}
      // Focusable so the arrow keys can turn it.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="cursor-grab touch-none rounded-md focus-visible:outline-2 focus-visible:outline-accent active:cursor-grabbing"
      style={{ width: size, height: size }}
    >
      <span ref={probe} hidden>
        <span className="text-ink" />
        <span className="text-ink-muted" />
        <span className="text-line" />
        <span className="text-accent" />
      </span>
      {colors && (
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ fov: 35, near: 0.1, far: 20 }}
          gl={{ antialias: true, alpha: true }}
          aria-hidden="true"
        >
          <CameraRig azimuth={azimuth} polar={polar} />
          <mesh>
            <sphereGeometry args={[1, 48, 32]} />
            <meshBasicMaterial
              color={colors.accent}
              transparent
              opacity={0.06}
              depthWrite={false}
            />
          </mesh>
          <Line points={circles.equator} color={colors.muted} opacity={0.7} />
          <Line points={circles.xz} color={colors.line} opacity={0.9} />
          <Line points={circles.yz} color={colors.line} opacity={0.9} />
          <Line points={axes.x} color={colors.muted} opacity={0.6} />
          <Line points={axes.y} color={colors.muted} opacity={0.6} />
          <Line points={axes.z} color={colors.muted} opacity={0.6} />
          <Label text="|0⟩" position={toThree(0, 0, 1.35)} color={colors.ink} />
          <Label text="|1⟩" position={toThree(0, 0, -1.35)} color={colors.ink} />
          <Label text="x" position={toThree(1.35, 0, 0)} color={colors.muted} />
          <Label text="y" position={toThree(0, 1.35, 0)} color={colors.muted} />
          <Arrow vector={vector} color={colors.accent} />
        </Canvas>
      )}
    </div>
  )
}
