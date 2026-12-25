import { useState, useRef, useCallback } from 'react'
import { audioEngine } from '../utils/audioEngine'

const HISTORY_LIMIT = 20

export default function DrawingModule() {
  const [color, setColor] = useState('#34d399')
  const [size, setSize] = useState(4)
  const [coords, setCoords] = useState('X: -, Y: -')
  const [canUndo, setCanUndo] = useState(false)
  const canvasRef = useRef(null)
  const isDrawing = useRef(false)
  const lastPoint = useRef(null)
  const lastMid = useRef(null)
  const history = useRef([])

  const colors = [
    { hex: '#34d399', label: 'Emerald' },
    { hex: '#2dd4bf', label: 'Teal' },
    { hex: '#38bdf8', label: 'Sky' },
    { hex: '#f43f5e', label: 'Rose' },
    { hex: '#facc15', label: 'Amber' },
  ]

  const getPoint = useCallback((e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }, [])

  const applyBrush = useCallback((ctx) => {
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = size
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.shadowColor = color
    ctx.shadowBlur = Math.min(18, size * 2)
  }, [color, size])

  const startDraw = useCallback((e) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx || !canvas) return
    if (e.currentTarget.setPointerCapture) {
      e.currentTarget.setPointerCapture(e.pointerId)
    }

    history.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
    if (history.current.length > HISTORY_LIMIT) history.current.shift()
    setCanUndo(true)

    isDrawing.current = true
    const p = getPoint(e)
    lastPoint.current = p
    lastMid.current = p

    ctx.save()
    applyBrush(ctx)
    ctx.beginPath()
    ctx.arc(p.x, p.y, Math.max(size / 2, 1), 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }, [applyBrush, getPoint])

  const drawMove = useCallback((e) => {
    const p = getPoint(e)
    setCoords(`X: ${Math.round(p.x)}, Y: ${Math.round(p.y)}`)
    if (!isDrawing.current) return

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx || !lastPoint.current || !lastMid.current) return

    const mid = {
      x: (lastPoint.current.x + p.x) / 2,
      y: (lastPoint.current.y + p.y) / 2,
    }

    ctx.save()
    applyBrush(ctx)
    ctx.beginPath()
    ctx.moveTo(lastMid.current.x, lastMid.current.y)
    ctx.quadraticCurveTo(lastPoint.current.x, lastPoint.current.y, mid.x, mid.y)
    ctx.stroke()
    ctx.restore()

    lastPoint.current = p
    lastMid.current = mid
  }, [applyBrush, getPoint])

  const stopDraw = useCallback((e) => {
    isDrawing.current = false
    lastPoint.current = null
    lastMid.current = null
    if (e?.currentTarget?.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }, [])

  const clearDrawing = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height)
    history.current = []
    setCanUndo(false)
    setCoords('X: -, Y: -')
  }, [])

  const undoDrawing = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const previous = history.current.pop()
    if (ctx && previous) ctx.putImageData(previous, 0, 0)
    setCanUndo(history.current.length > 0)
  }, [])

  const saveDrawing = useCallback(() => {
    const link = document.createElement('a')
    link.download = 'tapcanvas-acoustic-sketch.png'
    link.href = canvasRef.current?.toDataURL() || ''
    link.click()
  }, [])

  const spawnRipple = useCallback((x, y) => {
    const overlay = document.getElementById('rippleOverlay')
    if (!overlay) return
    const ripple = document.createElement('div')
    ripple.className = 'acoustic-ripple'
    ripple.style.left = `${x}px`
    ripple.style.top = `${y}px`
    overlay.appendChild(ripple)
    setTimeout(() => ripple.remove(), 650)
  }, [])

  return (
    <div className="w-full flex-col items-center module-view" id="moduleDrawing">
      <div className="w-full glass-card rounded-3xl p-6 md:p-7 border border-emerald-500/25 shadow-2xl flex flex-col items-center">
        <div className="w-full flex flex-wrap justify-between items-center gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold text-white">Neon Acoustic Whiteboard</h3>
            <p className="text-xs text-slate-400">Trace your finger across the calibrated desk surface</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center space-x-1.5 p-1 bg-black/40 rounded-xl border border-emerald-900/60">
              {colors.map((c) => (
                <button
                  key={c.hex}
                  title={c.label}
                  aria-label={c.label}
                  className={`draw-color-btn w-6 h-6 rounded-lg ${color === c.hex ? 'ring-2 ring-white/80' : ''}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setColor(c.hex)}
                />
              ))}
            </div>
            <div className="flex items-center space-x-2 text-xs font-mono px-2 py-1 bg-black/40 rounded-xl border border-emerald-900/60">
              <span className="text-slate-400">Size:</span>
              <input
                className="w-16 accent-emerald-400"
                id="drawSizeSlider"
                max="24"
                min="2"
                type="range"
                value={size}
                onChange={(e) => setSize(parseInt(e.target.value, 10))}
              />
            </div>
            <button
              className="px-3 py-1.5 rounded-xl bg-emerald-950 text-slate-300 hover:text-white hover:bg-emerald-900 text-xs border border-emerald-900/80 disabled:opacity-40 disabled:cursor-not-allowed"
              id="undoDrawingBtn"
              onClick={undoDrawing}
              disabled={!canUndo}
            >
              Undo
            </button>
            <button
              className="px-3 py-1.5 rounded-xl bg-emerald-950 text-slate-300 hover:text-white hover:bg-emerald-900 text-xs border border-emerald-900/80"
              id="clearDrawingBtn"
              onClick={clearDrawing}
            >
              Clear
            </button>
            <button
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-xs font-medium border border-emerald-500/30"
              id="saveDrawingBtn"
              onClick={saveDrawing}
            >
              Export PNG
            </button>
          </div>
        </div>

        <div
          className="relative w-full h-80 rounded-2xl overflow-hidden border border-emerald-900/60 bg-[#020b08] shadow-inner cursor-crosshair touch-none"
          onPointerDown={(e) => { startDraw(e); spawnRipple(e.clientX, e.clientY) }}
          onPointerMove={drawMove}
          onPointerUp={stopDraw}
          onPointerCancel={stopDraw}
        >
          <canvas ref={canvasRef} className="w-full h-full block" height="340" id="paintCanvas" width="800" />
        </div>

        <div className="w-full flex justify-between items-center mt-3 text-xs font-mono text-slate-400">
          <span>Continuous Acoustic Localization: <span className="text-emerald-400">Time-Frequency Tracking</span></span>
          <span className="text-teal-300" id="drawCoordsText">{coords}</span>
        </div>
      </div>
    </div>
  )
}
