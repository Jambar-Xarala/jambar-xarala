import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Color, ExtrudeGeometry, Float32BufferAttribute, MathUtils, Object3D, Shape, TorusGeometry } from 'three'
import gsap from 'gsap'

// Teintes de la marque utilisées sur fond sombre (mêmes valeurs que le thème d'origine du site)
const GREEN = '#38bd5e'
const DEEP_GREEN = '#197a45'
const YELLOW = '#f5c928'
const RED = '#ed343b'

const bevel = { depth: 0.32, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 6, curveSegments: 32 }

function letterJ() {
  const shape = new Shape()
  shape.moveTo(0.14, 1)
  shape.lineTo(0.42, 1)
  shape.lineTo(0.42, -0.3)
  shape.absarc(-0.05, -0.3, 0.47, 0, Math.PI, true)
  shape.lineTo(-0.52, -0.1)
  shape.lineTo(-0.24, -0.1)
  shape.lineTo(-0.24, -0.3)
  shape.absarc(-0.05, -0.3, 0.19, Math.PI, 0, false)
  shape.lineTo(0.14, 1)
  return shape
}

function letterX() {
  const points = [[-0.55, 0.62], [-0.24, 0.62], [0, 0.2], [0.24, 0.62], [0.55, 0.62], [0.17, 0], [0.55, -0.62], [0.24, -0.62], [0, -0.2], [-0.24, -0.62], [-0.55, -0.62], [-0.17, 0]]
  const shape = new Shape()
  points.forEach(([x, y], index) => (index ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  return shape
}

function star(outer = 0.16, inner = 0.065) {
  const shape = new Shape()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer
    const angle = Math.PI / 2 + (i * Math.PI) / 5
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (i) shape.lineTo(x, y)
    else shape.moveTo(x, y)
  }
  shape.closePath()
  return shape
}

function shaded(shape, from, to, options = bevel) {
  const geometry = new ExtrudeGeometry(shape, options)
  geometry.center()
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const a = new Color(from)
  const b = new Color(to)
  const color = new Color()
  const position = geometry.attributes.position
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i += 1) {
    const tx = (position.getX(i) - min.x) / (max.x - min.x || 1)
    const ty = (max.y - position.getY(i)) / (max.y - min.y || 1)
    color.lerpColors(a, b, MathUtils.clamp(tx * 0.65 + ty * 0.35, 0, 1)).toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

function ring(radius, tube) {
  const arc = Math.PI * 1.6
  const geometry = new TorusGeometry(radius, tube, 16, 240, arc)
  const position = geometry.attributes.position
  const colors = new Float32Array(position.count * 3)
  const stops = [new Color(RED), new Color(YELLOW), new Color(GREEN)]
  const color = new Color()
  for (let i = 0; i < position.count; i += 1) {
    let angle = Math.atan2(position.getY(i), position.getX(i))
    if (angle < 0) angle += Math.PI * 2
    const u = Math.min(angle / arc, 1)
    if (u < 0.5) color.lerpColors(stops[0], stops[1], u * 2)
    else color.lerpColors(stops[1], stops[2], (u - 0.5) * 2)
    color.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

function Monogram({ compact, lift }) {
  const group = useRef(null)
  const j = useRef(null)
  const x = useRef(null)
  const starMesh = useRef(null)
  const halo = useRef(null)
  const pixelMesh = useRef(null)
  const intro = useRef({ j: 0, x: 0, ring: 0, pixels: 0 })
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0, last: 0 })

  const geometries = useMemo(() => ({
    j: shaded(letterJ(), DEEP_GREEN, GREEN),
    x: shaded(letterX(), YELLOW, RED),
    star: shaded(star(), GREEN, DEEP_GREEN, { ...bevel, depth: 0.12, bevelThickness: 0.02, bevelSize: 0.015 }),
    ring: ring(1.85, 0.03),
  }), [])

  const pixels = useMemo(() => {
    const colors = [YELLOW, YELLOW, RED, RED, GREEN]
    return Array.from({ length: compact ? 22 : 38 }, (_, index) => {
      const burst = index % 3 !== 0
      const angle = burst ? MathUtils.randFloat(-10, 70) : MathUtils.randFloat(0, 360)
      const radius = burst ? MathUtils.randFloat(1.05, 2.3) : MathUtils.randFloat(1.95, 2.6)
      return {
        x: Math.cos(MathUtils.degToRad(angle)) * radius,
        y: Math.sin(MathUtils.degToRad(angle)) * radius,
        z: MathUtils.randFloat(-0.8, 0.9),
        scale: burst ? MathUtils.randFloat(0.05, 0.13) * (2.5 - radius) * 0.9 + 0.03 : MathUtils.randFloat(0.03, 0.06),
        color: colors[index % colors.length],
        phase: Math.random() * Math.PI * 2,
        speed: MathUtils.randFloat(0.4, 1),
        spin: MathUtils.randFloat(-0.9, 0.9),
        delay: Math.random() * 0.4,
      }
    })
  }, [compact])

  const dummy = useMemo(() => new Object3D(), [])

  useLayoutEffect(() => {
    const mesh = pixelMesh.current
    pixels.forEach((pixel, index) => {
      dummy.scale.setScalar(0.0001)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.setColorAt(index, new Color(pixel.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }, [pixels, dummy])

  useEffect(() => {
    const timeline = gsap.timeline({ delay: 0.15 })
      .to(intro.current, { j: 1, duration: 1.4, ease: 'expo.out' })
      .to(intro.current, { x: 1, duration: 1.4, ease: 'expo.out' }, 0.12)
      .to(intro.current, { ring: 1, duration: 1.8, ease: 'power3.out' }, 0.25)
      .to(intro.current, { pixels: 1, duration: 2, ease: 'expo.out' }, 0.55)

    function onMove(event) {
      pointer.current.tx = event.clientX / window.innerWidth * 2 - 1
      pointer.current.ty = event.clientY / window.innerHeight * 2 - 1
      pointer.current.last = performance.now()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      timeline.kill()
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const step = Math.min(delta, 0.05)
    const p = pointer.current
    const { j: jIn, x: xIn, ring: ringIn, pixels: pixelsIn } = intro.current

    if (performance.now() - p.last > 2500) {
      p.tx = Math.sin(t * 0.4) * 0.6
      p.ty = Math.cos(t * 0.3) * 0.35
    }
    p.x += (p.tx - p.x) * step * 2.5
    p.y += (p.ty - p.y) * step * 2.5

    group.current.rotation.set(p.y * 0.22, p.x * 0.42, 0)
    group.current.position.y = lift + Math.sin(t * 0.7) * 0.06

    j.current.position.set(-0.46 - (1 - jIn) * 3, -0.06, 0.22)
    j.current.rotation.set(0, (1 - jIn) * -1.6, 0)
    j.current.scale.setScalar(Math.max(jIn, 0.001))
    x.current.position.set(0.42 + (1 - xIn) * 3, 0.08, -0.05)
    x.current.rotation.set(0, (1 - xIn) * 1.6, 0)
    x.current.scale.setScalar(Math.max(xIn * 1.32, 0.001))
    starMesh.current.position.set(-0.36, -0.38, 0.48)
    starMesh.current.rotation.set(0, t * 0.8, 0)
    starMesh.current.scale.setScalar(Math.max(jIn, 0.001))

    halo.current.rotation.set(0.15, -0.2, MathUtils.degToRad(250) + Math.sin(t * 0.25) * 0.25 + (1 - ringIn) * -2)
    halo.current.scale.setScalar(0.6 + ringIn * 0.4)
    halo.current.material.opacity = ringIn

    pixels.forEach((pixel, index) => {
      const local = MathUtils.clamp((pixelsIn - pixel.delay) / (1 - pixel.delay), 0, 1)
      dummy.position.set(pixel.x * local, pixel.y * local + Math.sin(t * pixel.speed + pixel.phase) * 0.06, pixel.z * local)
      dummy.rotation.set(t * pixel.spin, t * pixel.spin * 0.6, pixel.phase)
      dummy.scale.setScalar(Math.max(pixel.scale * local, 0.0001))
      dummy.updateMatrix()
      pixelMesh.current.setMatrixAt(index, dummy.matrix)
    })
    pixelMesh.current.instanceMatrix.needsUpdate = true
  })

  return <group ref={group}>
    <mesh ref={halo} geometry={geometries.ring} position={[0, 0, -0.4]}>
      <meshBasicMaterial vertexColors transparent opacity={0} />
    </mesh>
    <mesh ref={x} geometry={geometries.x}>
      <meshStandardMaterial vertexColors metalness={0.2} roughness={0.32} />
    </mesh>
    <mesh ref={j} geometry={geometries.j}>
      <meshStandardMaterial vertexColors metalness={0.2} roughness={0.32} />
    </mesh>
    <mesh ref={starMesh} geometry={geometries.star}>
      <meshStandardMaterial vertexColors metalness={0.1} roughness={0.4} />
    </mesh>
    <instancedMesh ref={pixelMesh} args={[undefined, undefined, pixels.length]}>
      <boxGeometry />
      <meshStandardMaterial roughness={0.35} metalness={0.15} />
    </instancedMesh>
  </group>
}

export default function AdminScene({ distance = 9.4, compactDistance = 11, lift = 0.32, onReady }) {
  const wrapper = useRef(null)
  const [visible, setVisible] = useState(true)
  const compact = useMemo(() => window.matchMedia('(max-width: 900px)').matches, [])

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(wrapper.current)
    return () => observer.disconnect()
  }, [])

  return <div ref={wrapper} className="admin-scene">
    <Canvas
      flat
      frameloop={visible ? 'always' : 'never'}
      dpr={[1, compact ? 1.5 : 2]}
      camera={{ position: [0, 0, compact ? compactDistance : distance], fov: 35 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={() => onReady?.()}
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[-3, 4, 5]} intensity={2.6} />
      <pointLight position={[-3.5, -1, 2.5]} color={GREEN} intensity={18} distance={9} />
      <pointLight position={[3.5, 1.5, 2]} color={RED} intensity={14} distance={9} />
      <Monogram compact={compact} lift={lift} />
    </Canvas>
  </div>
}
