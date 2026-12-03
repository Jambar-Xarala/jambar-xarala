import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { CanvasTexture, Color, MathUtils, Object3D, SRGBColorSpace, Shape, ShapeGeometry, TextureLoader, TorusGeometry, Float32BufferAttribute } from 'three'
import gsap from 'gsap'

const GREEN = '#197a45'
const YELLOW = '#e1b91f'
const RED = '#c9363c'
const RING_ARC = Math.PI * 1.6
const RING_START = MathUtils.degToRad(261)

function roundedSquare(size, radius) {
  const h = size / 2
  const shape = new Shape()
  shape.moveTo(-h + radius, -h)
  shape.lineTo(h - radius, -h)
  shape.quadraticCurveTo(h, -h, h, -h + radius)
  shape.lineTo(h, h - radius)
  shape.quadraticCurveTo(h, h, h - radius, h)
  shape.lineTo(-h + radius, h)
  shape.quadraticCurveTo(-h, h, -h, h - radius)
  shape.lineTo(-h, -h + radius)
  shape.quadraticCurveTo(-h, -h, -h + radius, -h)
  const geometry = new ShapeGeometry(shape, 10)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / size + 0.5, uv.getY(i) / size + 0.5)
  return geometry
}

function canvasTexture(draw, size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  draw(canvas.getContext('2d'), size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

// Anneau ouvert comme celui du logo : rouge à droite, jaune en haut, vert à gauche.
function ringGeometry(radius, tube) {
  const geometry = new TorusGeometry(radius, tube, 18, 260, RING_ARC)
  const position = geometry.attributes.position
  const colors = new Float32Array(position.count * 3)
  const red = new Color(RED)
  const yellow = new Color(YELLOW)
  const green = new Color(GREEN)
  const color = new Color()
  for (let i = 0; i < position.count; i += 1) {
    let angle = Math.atan2(position.getY(i), position.getX(i))
    if (angle < 0) angle += Math.PI * 2
    const u = Math.min(angle / RING_ARC, 1)
    if (u < 0.34) color.copy(red)
    else if (u < 0.66) color.lerpColors(red, yellow, (u - 0.34) / 0.32)
    else color.lerpColors(yellow, green, Math.min((u - 0.66) / 0.3, 1))
    color.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

// Les « pixels » qui s'échappent du X dans le logo : surtout en haut à droite, quelques-uns autour.
function makePixels(count, size) {
  const colors = [YELLOW, YELLOW, YELLOW, RED, RED, GREEN]
  return Array.from({ length: count }, (_, index) => {
    const burst = index < count * 0.6
    let x
    let y
    if (burst) {
      x = MathUtils.randFloat(0.32, 0.95) * size
      y = MathUtils.randFloat(0.28, 0.9) * size
    } else {
      // jamais à gauche de la carte, pour ne pas passer sur le titre
      const angle = MathUtils.degToRad(MathUtils.randFloat(-115, 115))
      const radius = MathUtils.randFloat(0.68, 0.9) * size
      x = Math.cos(angle) * radius
      y = Math.sin(angle) * radius
    }
    const distance = Math.hypot(x, y) / size
    return {
      x, y, z: MathUtils.randFloat(-0.35, 0.45) * size,
      scale: MathUtils.randFloat(0.022, 0.05) * size * (burst ? 1.25 - distance * 0.5 : 0.8),
      color: colors[index % colors.length],
      phase: Math.random() * Math.PI * 2,
      speed: MathUtils.randFloat(0.5, 1.1),
      spin: MathUtils.randFloat(-0.8, 0.8),
      delay: Math.random() * 0.35,
    }
  })
}

function Scene({ layout, compact, onReady }) {
  const texture = useLoader(TextureLoader, '/jambar-logo.jpeg')
  const { size, viewport } = useThree()
  const card = useRef(null)
  const ring = useRef(null)
  const pixelGroup = useRef(null)
  const pixelMesh = useRef(null)
  const cardMaterial = useRef(null)
  const shadowMaterial = useRef(null)
  const ringMaterial = useRef(null)
  const sheen = useRef(null)
  const intro = useRef({ card: 0, ring: 0, pixels: 0 })
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0, last: 0 })

  const unit = viewport.height / size.height
  const cardSize = layout.height * unit * 0.94
  const cardX = (layout.cx - size.width / 2) * unit
  const cardY = -(layout.cy - size.height / 2) * unit

  texture.colorSpace = SRGBColorSpace
  const cardGeometry = useMemo(() => roundedSquare(cardSize, cardSize * 0.035), [cardSize])
  const borderGeometry = useMemo(() => roundedSquare(cardSize * 1.018, cardSize * 0.04), [cardSize])
  const ringMesh = useMemo(() => ringGeometry(cardSize * 0.64, cardSize * 0.011), [cardSize])
  const pixels = useMemo(() => makePixels(compact ? 26 : 44, cardSize), [compact, cardSize])
  const textures = useMemo(() => ({
    border: canvasTexture((ctx, s) => {
      const gradient = ctx.createLinearGradient(0, s, s, 0)
      gradient.addColorStop(0, GREEN)
      gradient.addColorStop(0.5, YELLOW)
      gradient.addColorStop(1, RED)
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, s, s)
    }),
    shadow: canvasTexture((ctx, s) => {
      const gradient = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
      gradient.addColorStop(0, 'rgba(23, 32, 30, .5)')
      gradient.addColorStop(0.55, 'rgba(23, 32, 30, .2)')
      gradient.addColorStop(1, 'rgba(23, 32, 30, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, s, s)
    }, 128),
    sheen: canvasTexture((ctx, s) => {
      const gradient = ctx.createLinearGradient(0, 0, s, s)
      gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0)')
      gradient.addColorStop(0.5, 'rgba(255, 255, 255, .55)')
      gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, s, s)
    }),
  }), [])

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const mesh = pixelMesh.current
    pixels.forEach((pixel, index) => {
      dummy.position.set(0, 0, 0)
      dummy.scale.setScalar(0.0001)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.setColorAt(index, new Color(pixel.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }, [pixels])

  useEffect(() => {
    onReady()
    const timeline = gsap.timeline()
      .to(intro.current, { card: 1, duration: 1.3, ease: 'power3.out' })
      .to(intro.current, { ring: 1, duration: 1.6, ease: 'power2.out' }, 0.2)
      .to(intro.current, { pixels: 1, duration: 1.9, ease: 'expo.out' }, 0.45)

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
  }, [onReady])

  const dummy = useMemo(() => new Object3D(), [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const step = Math.min(delta, 0.05)
    const p = pointer.current
    const { card: cardIn, ring: ringIn, pixels: pixelsIn } = intro.current

    if (performance.now() - p.last > 2500) {
      p.tx = Math.sin(t * 0.45) * 0.45
      p.ty = Math.cos(t * 0.35) * 0.3
    }
    p.x += (p.tx - p.x) * step * 3
    p.y += (p.ty - p.y) * step * 3

    card.current.rotation.set(p.y * 0.16, p.x * 0.24 + (1 - cardIn) * -0.6, 0)
    card.current.position.y = cardY + Math.sin(t * 0.8) * cardSize * 0.012
    card.current.scale.setScalar(0.86 + cardIn * 0.14)
    cardMaterial.current.opacity = cardIn
    shadowMaterial.current.opacity = cardIn * 0.9
    sheen.current.material.opacity = cardIn * (0.08 + Math.abs(p.x) * 0.22)
    textures.sheen.offset.set(-p.x * 0.35, p.y * 0.35)

    ring.current.rotation.set(p.y * 0.1, p.x * 0.14, RING_START + Math.sin(t * 0.3) * 0.18)
    ring.current.scale.setScalar(0.7 + ringIn * 0.3)
    ringMaterial.current.opacity = ringIn

    pixelGroup.current.position.set(cardX + p.x * cardSize * 0.04, cardY - p.y * cardSize * 0.03, 0)
    pixels.forEach((pixel, index) => {
      const local = MathUtils.clamp((pixelsIn - pixel.delay) / (1 - pixel.delay), 0, 1)
      dummy.position.set(
        pixel.x * local,
        pixel.y * local + Math.sin(t * pixel.speed + pixel.phase) * cardSize * 0.02,
        pixel.z * local,
      )
      dummy.rotation.set(t * pixel.spin, t * pixel.spin * 0.7, pixel.phase)
      dummy.scale.setScalar(Math.max(pixel.scale * local, 0.0001))
      dummy.updateMatrix()
      pixelMesh.current.setMatrixAt(index, dummy.matrix)
    })
    pixelMesh.current.instanceMatrix.needsUpdate = true
  })

  return <>
    <ambientLight intensity={1.5} />
    <directionalLight position={[3, 4, 6]} intensity={2.2} />

    <mesh position={[cardX + cardSize * 0.04, cardY - cardSize * 0.08, -cardSize * 0.25]} scale={[cardSize * 1.5, cardSize * 1.35, 1]}>
      <planeGeometry />
      <meshBasicMaterial ref={shadowMaterial} map={textures.shadow} transparent depthWrite={false} opacity={0} />
    </mesh>

    <mesh ref={ring} position={[cardX, cardY, -cardSize * 0.12]} geometry={ringMesh}>
      <meshBasicMaterial ref={ringMaterial} vertexColors transparent opacity={0} />
    </mesh>

    <group ref={card} position={[cardX, cardY, 0]}>
      <mesh geometry={borderGeometry} position={[0, 0, -0.002]}>
        <meshBasicMaterial map={textures.border} />
      </mesh>
      <mesh geometry={cardGeometry}>
        <meshBasicMaterial ref={cardMaterial} map={texture} transparent opacity={0} />
      </mesh>
      <mesh ref={sheen} geometry={cardGeometry} position={[0, 0, 0.002]}>
        <meshBasicMaterial map={textures.sheen} transparent depthWrite={false} opacity={0} />
      </mesh>
    </group>

    <group ref={pixelGroup}>
      <instancedMesh ref={pixelMesh} args={[undefined, undefined, pixels.length]}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.38} metalness={0.15} />
      </instancedMesh>
    </group>
  </>
}

export default function BrandScene({ frameRef, onReady }) {
  const wrapper = useRef(null)
  const [layout, setLayout] = useState(null)
  const [visible, setVisible] = useState(true)
  const compact = useMemo(() => window.matchMedia('(max-width: 800px)').matches, [])

  useLayoutEffect(() => {
    function measure() {
      const box = wrapper.current.getBoundingClientRect()
      const frame = frameRef.current.getBoundingClientRect()
      setLayout({ cx: frame.left - box.left + frame.width / 2, cy: frame.top - box.top + frame.height / 2, height: Math.min(frame.height, frame.width) })
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(wrapper.current)
    resize.observe(frameRef.current)
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(wrapper.current)
    return () => {
      resize.disconnect()
      observer.disconnect()
    }
  }, [frameRef])

  return <div ref={wrapper} className="brand-scene" aria-hidden="true">
    {layout && <Canvas
      flat
      frameloop={visible ? 'always' : 'never'}
      dpr={[1, compact ? 1.5 : 2]}
      camera={{ position: [0, 0, 8], fov: 35 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
    >
      <Suspense fallback={null}>
        <Scene layout={layout} compact={compact} onReady={onReady} />
      </Suspense>
    </Canvas>}
  </div>
}
