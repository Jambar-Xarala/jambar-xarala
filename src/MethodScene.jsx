import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, EdgesGeometry, ExtrudeGeometry, SRGBColorSpace, Shape } from 'three'

// Une plaque par étape, en escalier : de la base (écouter) au sommet (transmettre).
const STEP_COLORS = ['#38bd5e', '#9fcf45', '#f5c928', '#ed343b']
const WIDTH = 2.7
const DEPTH = 1.7
const GAP = 0.5
// chaque marche recule pour que les étiquettes du dessous restent visibles
const STEP_BACK = 0.72

function slabGeometry() {
  const radius = 0.16
  const w = WIDTH / 2
  const d = DEPTH / 2
  const shape = new Shape()
  shape.moveTo(-w + radius, -d)
  shape.lineTo(w - radius, -d)
  shape.quadraticCurveTo(w, -d, w, -d + radius)
  shape.lineTo(w, d - radius)
  shape.quadraticCurveTo(w, d, w - radius, d)
  shape.lineTo(-w + radius, d)
  shape.quadraticCurveTo(-w, d, -w, d - radius)
  shape.lineTo(-w, -d + radius)
  shape.quadraticCurveTo(-w, -d, -w + radius, -d)
  const geometry = new ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 4, curveSegments: 12 })
  geometry.rotateX(-Math.PI / 2)
  geometry.center()
  return geometry
}

function labelTexture(number, title, color) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 300
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.font = '600 190px "Space Grotesk", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText(number, 40, 160)
  ctx.fillStyle = '#f6f7f2'
  ctx.font = '500 64px "DM Mono", monospace'
  ctx.fillText(title.toUpperCase(), 330, 165)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function Stack({ active, labels, fontsReady }) {
  const group = useRef(null)
  const slabs = useRef([])
  const pointer = useRef({ x: 0, tx: 0, last: 0 })
  const geometry = useMemo(() => slabGeometry(), [])
  const edges = useMemo(() => new EdgesGeometry(geometry, 25), [geometry])
  const textures = useMemo(
    () => labels.map((title, index) => labelTexture(String(index + 1).padStart(2, '0'), title, STEP_COLORS[index])),
    // les polices doivent être chargées avant de dessiner les étiquettes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [labels.join('|'), fontsReady],
  )
  const colors = useMemo(() => STEP_COLORS.map((hex) => new Color(hex)), [])
  const top = 0.085

  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures])

  useEffect(() => {
    function onMove(event) {
      pointer.current.tx = event.clientX / window.innerWidth * 2 - 1
      pointer.current.last = performance.now()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const step = Math.min(delta, 0.05)
    const p = pointer.current
    if (performance.now() - p.last > 2500) p.tx = Math.sin(t * 0.35) * 0.5
    p.x += (p.tx - p.x) * step * 2
    group.current.rotation.y = -0.62 + p.x * 0.22
    group.current.position.y = Math.sin(t * 0.6) * 0.04

    slabs.current.forEach((slab, index) => {
      if (!slab) return
      const isActive = index === active
      const lift = isActive ? 0.34 : index > active ? 0.12 : 0
      slab.group.position.y += (index * GAP + lift - slab.group.position.y) * step * 4
      const glow = isActive ? 1 : 0.32
      slab.edge.opacity += (glow - slab.edge.opacity) * step * 4
      slab.label.opacity += ((isActive ? 1 : 0.5) - slab.label.opacity) * step * 4
      slab.body.emissiveIntensity += ((isActive ? 0.06 : 0) - slab.body.emissiveIntensity) * step * 4
    })
  })

  return <group ref={group}>
    <group position={[0, 0, (labels.length - 1) * STEP_BACK / 2]}>
    {labels.map((title, index) => <group
      key={index}
      ref={(node) => {
        if (!node) return
        const [body, edge, label] = [node.children[0].material, node.children[1].material, node.children[2].material]
        slabs.current[index] = { group: node, body, edge, label }
      }}
      position={[0, index * GAP, -index * STEP_BACK]}
    >
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#17231e" emissive={colors[index]} emissiveIntensity={0} metalness={0.35} roughness={0.32} transparent opacity={0.94} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={colors[index]} transparent opacity={0.32} />
      </lineSegments>
      <mesh position={[0, top + 0.004, 0.36]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.25, 0.66]} />
        <meshBasicMaterial map={textures[index]} transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>)}
    </group>
  </group>
}

export default function MethodScene({ active, labels, onReady }) {
  const wrapper = useRef(null)
  const [visible, setVisible] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)

  useEffect(() => {
    Promise.all([
      document.fonts.load('600 190px "Space Grotesk"'),
      document.fonts.load('500 64px "DM Mono"'),
    ]).finally(() => setFontsReady(true))
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(wrapper.current)
    return () => observer.disconnect()
  }, [])

  return <div ref={wrapper} className="method-scene" aria-hidden="true">
    <Canvas
      flat
      frameloop={visible ? 'always' : 'never'}
      dpr={[1, 2]}
      camera={{ position: [0, 3.6, 6.4], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 0.9, 0)
        onReady?.()
      }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[-3, 6, 4]} intensity={2.4} />
      <pointLight position={[3, 2, 3]} color="#f5c928" intensity={10} distance={10} />
      <Stack active={active} labels={labels} fontsReady={fontsReady} />
    </Canvas>
  </div>
}
