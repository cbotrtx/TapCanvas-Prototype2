import { useState, useRef, useCallback, useEffect } from 'react'
import { audioEngine } from '../utils/audioEngine'

const W = 600
const H = 320
const GROUND_Y = 286
const BIRD_X = 118
const BIRD_R = 13
const GRAVITY = 1250
const JUMP_VELOCITY = -390
const MAX_FALL_SPEED = 560
const PIPE_WIDTH = 52
const PIPE_GAP = 116
const PIPE_SPEED = 165
const PIPE_INTERVAL = 1.45

export default function GameModule() {
  const [gameRunning, setGameRunning] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(0)

  const canvasRef = useRef(null)
  const animationRef = useRef(null)
  const gameRunningRef = useRef(false)
  const birdY = useRef(H / 2)
  const birdVel = useRef(0)
  const pipes = useRef([])
  const spawnTimer = useRef(0.7)
  const worldOffset = useRef(0)
  const wingPhase = useRef(0)
  const scoreRef = useRef(0)
  const highScoreRef = useRef(0)

  const endGame = useCallback(() => {
    if (!gameRunningRef.current) return
    gameRunningRef.current = false
    if (animationRef.current) cancelAnimationFrame(animationRef.current)
    setGameRunning(false)
    setGameOver(true)
    audioEngine.playTapChirp(180, 0.22)
    if (scoreRef.current > highScoreRef.current) {
      highScoreRef.current = scoreRef.current
      setHighScore(scoreRef.current)
    }
  }, [])

  const flapBird = useCallback(() => {
    if (!gameRunningRef.current) return
    birdVel.current = JUMP_VELOCITY
    wingPhase.current = 0
    audioEngine.playTapChirp(840, 0.045)
  }, [])

  const resetGame = useCallback(() => {
    birdY.current = H / 2
    birdVel.current = 0
    pipes.current = []
    spawnTimer.current = 0.7
    worldOffset.current = 0
    wingPhase.current = 0
    scoreRef.current = 0
    setScore(0)
    setGameOver(false)
  }, [])

  const startGame = useCallback(() => {
    resetGame()
    audioEngine.init()
    gameRunningRef.current = true
    setGameRunning(true)
    audioEngine.playTapChirp(620, 0.04)
  }, [resetGame])

  useEffect(() => {
    if (!gameRunning) return undefined

    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let lastTime = performance.now()

    const drawBackground = () => {
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#04130f')
      sky.addColorStop(0.65, '#082a21')
      sky.addColorStop(1, '#0b3a2d')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, W, H)

      ctx.fillStyle = 'rgba(52, 211, 153, 0.05)'
      for (let i = 0; i < 6; i++) {
        const x = ((i * 130 - worldOffset.current * 0.15) % (W + 160) + W + 160) % (W + 160) - 80
        const y = 40 + (i % 3) * 38
        ctx.beginPath()
        ctx.arc(x, y, 26 + (i % 2) * 10, 0, Math.PI * 2)
        ctx.arc(x + 28, y + 6, 20, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.fillStyle = 'rgba(16, 185, 129, 0.08)'
      ctx.beginPath()
      ctx.moveTo(0, GROUND_Y)
      for (let x = 0; x <= W; x += 30) {
        const y = GROUND_Y - 34 - Math.sin((x + worldOffset.current * 0.3) * 0.018) * 22
        ctx.lineTo(x, y)
      }
      ctx.lineTo(W, GROUND_Y)
      ctx.closePath()
      ctx.fill()
    }

    const drawPipe = (pipe) => {
      const bottomY = pipe.top + PIPE_GAP
      const pipeGrad = ctx.createLinearGradient(pipe.x, 0, pipe.x + PIPE_WIDTH, 0)
      pipeGrad.addColorStop(0, '#047857')
      pipeGrad.addColorStop(0.45, '#10b981')
      pipeGrad.addColorStop(1, '#065f46')

      ctx.fillStyle = pipeGrad
      ctx.fillRect(pipe.x, 0, PIPE_WIDTH, pipe.top)
      ctx.fillRect(pipe.x, bottomY, PIPE_WIDTH, GROUND_Y - bottomY)

      ctx.fillStyle = '#34d399'
      ctx.fillRect(pipe.x - 4, pipe.top - 12, PIPE_WIDTH + 8, 12)
      ctx.fillRect(pipe.x - 4, bottomY, PIPE_WIDTH + 8, 12)

      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.fillRect(pipe.x + 6, 0, 6, pipe.top)
      ctx.fillRect(pipe.x + 6, bottomY + 12, 6, Math.max(0, GROUND_Y - bottomY - 12))
    }

    const drawBird = () => {
      ctx.save()
      ctx.translate(BIRD_X, birdY.current)
      ctx.rotate(Math.min(Math.PI / 4, Math.max(-Math.PI / 4, birdVel.current * 0.0011)))

      const wingSwing = Math.sin(wingPhase.current * 16) * 4

      ctx.fillStyle = '#facc15'
      ctx.beginPath()
      ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#92400e'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = '#fde68a'
      ctx.beginPath()
      ctx.ellipse(-1, 5, 8, 5, 0, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#f59e0b'
      ctx.beginPath()
      ctx.ellipse(-5, 3 + wingSwing, 7, 4, -0.25, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(6, -5, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.beginPath()
      ctx.arc(7.5, -5, 2.2, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#f97316'
      ctx.beginPath()
      ctx.moveTo(10, 1)
      ctx.lineTo(19, 4)
      ctx.lineTo(10, 8)
      ctx.closePath()
      ctx.fill()

      ctx.restore()
    }

    const drawGround = () => {
      ctx.fillStyle = '#052e23'
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y)
      ctx.fillStyle = '#10b981'
      ctx.fillRect(0, GROUND_Y, W, 3)

      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)'
      const offset = worldOffset.current % 32
      for (let x = -offset; x < W; x += 32) {
        ctx.fillRect(x, GROUND_Y + 10, 16, 3)
      }
    }

    const loop = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.033)
      lastTime = now

      worldOffset.current += PIPE_SPEED * dt
      wingPhase.current += dt

      birdVel.current = Math.min(MAX_FALL_SPEED, birdVel.current + GRAVITY * dt)
      birdY.current += birdVel.current * dt

      spawnTimer.current -= dt
      if (spawnTimer.current <= 0) {
        const maxTop = GROUND_Y - PIPE_GAP - 50
        const top = Math.floor(50 + Math.random() * (maxTop - 50))
        pipes.current.push({ x: W, top, passed: false })
        spawnTimer.current = PIPE_INTERVAL
      }

      for (let i = pipes.current.length - 1; i >= 0; i--) {
        const pipe = pipes.current[i]
        pipe.x -= PIPE_SPEED * dt

        if (!pipe.passed && pipe.x + PIPE_WIDTH < BIRD_X) {
          pipe.passed = true
          scoreRef.current += 1
          setScore(scoreRef.current)
          if (scoreRef.current > highScoreRef.current) {
            highScoreRef.current = scoreRef.current
            setHighScore(scoreRef.current)
          }
          audioEngine.playTapChirp(1050, 0.04)
        }

        const hitsHorizontally = BIRD_X + BIRD_R > pipe.x && BIRD_X - BIRD_R < pipe.x + PIPE_WIDTH
        const hitsVertically = birdY.current - BIRD_R < pipe.top || birdY.current + BIRD_R > pipe.top + PIPE_GAP
        if (hitsHorizontally && hitsVertically) {
          drawBackground()
          pipes.current.forEach(drawPipe)
          drawGround()
          drawBird()
          endGame()
          return
        }

        if (pipe.x + PIPE_WIDTH < -10) {
          pipes.current.splice(i, 1)
        }
      }

      if (birdY.current + BIRD_R >= GROUND_Y || birdY.current - BIRD_R <= 0) {
        birdY.current = Math.max(BIRD_R, Math.min(GROUND_Y - BIRD_R, birdY.current))
        drawBackground()
        pipes.current.forEach(drawPipe)
        drawGround()
        drawBird()
        endGame()
        return
      }

      drawBackground()
      pipes.current.forEach(drawPipe)
      drawGround()
      drawBird()

      animationRef.current = requestAnimationFrame(loop)
    }

    animationRef.current = requestAnimationFrame(loop)

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
    }
  }, [gameRunning, endGame])

  const handleCanvasTap = useCallback((e) => {
    const overlay = document.getElementById('rippleOverlay')
    if (overlay) {
      const ripple = document.createElement('div')
      ripple.className = 'acoustic-ripple'
      ripple.style.left = `${e.clientX}px`
      ripple.style.top = `${e.clientY}px`
      overlay.appendChild(ripple)
      setTimeout(() => ripple.remove(), 650)
    }
    flapBird()
  }, [flapBird])

  const handleKeyDown = useCallback((e) => {
    if (e.code === 'Space' && gameRunningRef.current) {
      e.preventDefault()
      flapBird()
    }
  }, [flapBird])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <div className="w-full flex-col items-center module-view" id="moduleGame">
      <div className="w-full glass-card rounded-3xl p-6 md:p-7 border border-emerald-500/25 shadow-2xl flex flex-col items-center">
        <div className="w-full flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center">
              <span>Acoustic Surface Arcade: Flappy Tap</span>
              <span className="ml-2 text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">Tap Physical Desk To Jump</span>
            </h3>
          </div>
          <div className="flex items-center space-x-3">
            <span className="font-mono text-sm text-slate-300">Score: <span className="text-emerald-400 font-bold text-base" id="gameScoreVal">{score}</span></span>
            <span className="font-mono text-sm text-slate-400">Best: <span className="text-teal-300" id="gameHighScoreVal">{highScore}</span></span>
            <button
              className="px-3 py-1 bg-emerald-950 text-emerald-300 hover:bg-emerald-900 rounded-lg text-xs font-medium border border-emerald-500/30"
              id="resetGameBtn"
              onClick={startGame}
            >
              Restart
            </button>
          </div>
        </div>

        <div className="relative w-full max-w-2xl h-80 rounded-2xl overflow-hidden border border-emerald-900/60 bg-[#061814] shadow-2xl flex items-center justify-center">
          <canvas
            ref={canvasRef}
            className="w-full h-full block cursor-pointer touch-none"
            height={H}
            id="flappyCanvas"
            width={W}
            onPointerDown={handleCanvasTap}
          />
          <div
            className={`absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 ${gameRunning ? 'hidden' : ''}`}
            id="gameOverlayScreen"
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400 flex items-center justify-center text-2xl mb-3 shadow-glow-sm">
              {gameOver ? '💥' : '⚡'}
            </div>
            <h4 className="text-xl font-bold text-white mb-1">{gameOver ? 'Game Over' : 'Desk Vibration Trigger'}</h4>
            <p className="text-xs text-slate-300 max-w-md mb-4">
              {gameOver
                ? `Score ${score} · Best ${highScore}`
                : 'Tap on your physical surface (or click anywhere on canvas) to send an impulse acoustic wave and flap the pixel bird!'}
            </p>
            <button
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-glow-md transition active:scale-95"
              id="startGameBtn"
              onClick={startGame}
            >
              {gameOver ? 'Play Again' : 'Start Arcade'}
            </button>
          </div>
        </div>

        <div className="w-full flex justify-between items-center mt-3 text-xs font-mono text-slate-400">
          <span>Threshold Piezo Impulse: <span className="text-emerald-400">&gt; 350 mV</span></span>
          <span>Acoustic Tap Sensitivity: <span className="text-emerald-300">Adaptive GCC-PHAT</span></span>
        </div>
      </div>
    </div>
  )
}
