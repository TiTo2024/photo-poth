import { useEffect, useRef, useState } from 'react'
import { SonyWordmark } from './SonyWordmark'

interface SketchRevealScreenProps {
  photo: Blob
  onComplete: () => void
  onCancel: () => void
}

interface Point {
  x: number
  y: number
}

interface InkStroke {
  points: Point[]
  lineWidth: number
}

interface BrushPath {
  points: Point[]
  widthRatio: number
}

type SketchPhase = 'sketching' | 'coloring' | 'revealing'

const ANALYSIS_WIDTH = 320
const ANALYSIS_HEIGHT = 400
const DRAW_DURATION_MS = 10000
const COLOR_DURATION_MS = 5000
const REVEAL_DURATION_MS = 500

function shuffleArray<T>(items: T[]): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

function smoothPoints(points: Point[]): Point[] {
  if (points.length < 3) {
    return points
  }

  const smoothed: Point[] = [points[0]]
  for (let i = 1; i < points.length - 1; i += 1) {
    smoothed.push({
      x: (points[i - 1].x + points[i].x * 2 + points[i + 1].x) / 4,
      y: (points[i - 1].y + points[i].y * 2 + points[i + 1].y) / 4,
    })
  }
  smoothed.push(points[points.length - 1])
  return smoothed
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  targetWidth: number,
  targetHeight: number,
) {
  const scale = Math.max(targetWidth / image.width, targetHeight / image.height)
  const sw = targetWidth / scale
  const sh = targetHeight / scale
  const sx = (image.width - sw) / 2
  const sy = (image.height - sh) / 2
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight)
}

function extractPortraitStrokes(bitmap: ImageBitmap): InkStroke[] {
  const offscreen = document.createElement('canvas')
  offscreen.width = ANALYSIS_WIDTH
  offscreen.height = ANALYSIS_HEIGHT
  const ctx = offscreen.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    return []
  }

  drawImageCover(ctx, bitmap, ANALYSIS_WIDTH, ANALYSIS_HEIGHT)

  const { data } = ctx.getImageData(0, 0, ANALYSIS_WIDTH, ANALYSIS_HEIGHT)
  const total = ANALYSIS_WIDTH * ANALYSIS_HEIGHT
  const rawGray = new Float32Array(total)

  for (let i = 0; i < total; i += 1) {
    const offset = i * 4
    rawGray[i] = 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]
  }

  // Light 3x3 Gaussian blur to suppress skin/paper noise and keep clean contours.
  const gray = new Float32Array(total)
  for (let y = 1; y < ANALYSIS_HEIGHT - 1; y += 1) {
    for (let x = 1; x < ANALYSIS_WIDTH - 1; x += 1) {
      const idx = y * ANALYSIS_WIDTH + x
      gray[idx] =
        (rawGray[idx - ANALYSIS_WIDTH - 1] +
          2 * rawGray[idx - ANALYSIS_WIDTH] +
          rawGray[idx - ANALYSIS_WIDTH + 1] +
          2 * rawGray[idx - 1] +
          4 * rawGray[idx] +
          2 * rawGray[idx + 1] +
          rawGray[idx + ANALYSIS_WIDTH - 1] +
          2 * rawGray[idx + ANALYSIS_WIDTH] +
          rawGray[idx + ANALYSIS_WIDTH + 1]) /
        16
    }
  }

  const magnitude = new Float32Array(total)
  const direction = new Float32Array(total)

  for (let y = 2; y < ANALYSIS_HEIGHT - 2; y += 1) {
    for (let x = 2; x < ANALYSIS_WIDTH - 2; x += 1) {
      const idx = y * ANALYSIS_WIDTH + x
      const gx =
        -gray[idx - ANALYSIS_WIDTH - 1] +
        gray[idx - ANALYSIS_WIDTH + 1] -
        2 * gray[idx - 1] +
        2 * gray[idx + 1] -
        gray[idx + ANALYSIS_WIDTH - 1] +
        gray[idx + ANALYSIS_WIDTH + 1]
      const gy =
        -gray[idx - ANALYSIS_WIDTH - 1] -
        2 * gray[idx - ANALYSIS_WIDTH] -
        gray[idx - ANALYSIS_WIDTH + 1] +
        gray[idx + ANALYSIS_WIDTH - 1] +
        2 * gray[idx + ANALYSIS_WIDTH] +
        gray[idx + ANALYSIS_WIDTH + 1]

      magnitude[idx] = Math.hypot(gx, gy)
      direction[idx] = Math.atan2(gy, gx)
    }
  }

  // Non-maximum suppression for crisp 1px ink outlines.
  const edges = new Uint8Array(total)
  const edgeThreshold = 28

  for (let y = 3; y < ANALYSIS_HEIGHT - 3; y += 1) {
    for (let x = 3; x < ANALYSIS_WIDTH - 3; x += 1) {
      const idx = y * ANALYSIS_WIDTH + x
      const mag = magnitude[idx]
      if (mag < edgeThreshold) {
        continue
      }

      const angle = ((direction[idx] * 180) / Math.PI + 180) % 180
      let m1 = 0
      let m2 = 0

      if (angle < 22.5 || angle >= 157.5) {
        m1 = magnitude[idx - 1]
        m2 = magnitude[idx + 1]
      } else if (angle < 67.5) {
        m1 = magnitude[idx - ANALYSIS_WIDTH + 1]
        m2 = magnitude[idx + ANALYSIS_WIDTH - 1]
      } else if (angle < 112.5) {
        m1 = magnitude[idx - ANALYSIS_WIDTH]
        m2 = magnitude[idx + ANALYSIS_WIDTH]
      } else {
        m1 = magnitude[idx - ANALYSIS_WIDTH - 1]
        m2 = magnitude[idx + ANALYSIS_WIDTH + 1]
      }

      if (mag >= m1 && mag >= m2) {
        edges[idx] = 1
      }
    }
  }

  const visited = new Uint8Array(total)
  const strokes: InkStroke[] = []
  const searchOffsets = [
    [-1, -1], [0, -1], [1, -1],
    [-1, 0],           [1, 0],
    [-1, 1],  [0, 1],  [1, 1],
    [-2, 0],  [2, 0],  [0, -2], [0, 2],
    [-2, -1], [2, -1], [-2, 1], [2, 1],
    [-1, -2], [1, -2], [-1, 2], [1, 2],
  ]

  for (let y = 3; y < ANALYSIS_HEIGHT - 3; y += 1) {
    for (let x = 3; x < ANALYSIS_WIDTH - 3; x += 1) {
      const startIdx = y * ANALYSIS_WIDTH + x
      if (!edges[startIdx] || visited[startIdx]) {
        continue
      }

      const rawPoints: Point[] = []
      let cx = x
      let cy = y
      visited[startIdx] = 1
      rawPoints.push({ x: cx / ANALYSIS_WIDTH, y: cy / ANALYSIS_HEIGHT })

      while (rawPoints.length < 140) {
        let nextX = -1
        let nextY = -1

        for (const [dx, dy] of searchOffsets) {
          const nx = cx + dx
          const ny = cy + dy
          if (nx < 2 || nx >= ANALYSIS_WIDTH - 2 || ny < 2 || ny >= ANALYSIS_HEIGHT - 2) {
            continue
          }
          const nIdx = ny * ANALYSIS_WIDTH + nx
          if (edges[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1
            nextX = nx
            nextY = ny
            break
          }
        }

        if (nextX === -1) {
          break
        }

        cx = nextX
        cy = nextY
        rawPoints.push({ x: cx / ANALYSIS_WIDTH, y: cy / ANALYSIS_HEIGHT })
      }

      if (rawPoints.length >= 5) {
        const points = smoothPoints(rawPoints)
        // Randomly reverse stroke direction for organic freehand movement.
        if (Math.random() > 0.5) {
          points.reverse()
        }
        strokes.push({
          points,
          lineWidth: 1.35 + (strokes.length % 2) * 0.35,
        })
      }
    }
  }

  return shuffleArray(strokes)
}

/**
 * Generates a continuous artist-like sweeping brush path (zig-zag passes
 * across the canvas with slight organic wobble) so colouring looks like
 * real brush strokes rather than random popping blobs.
 */
function createPaintingPath(): BrushPath {
  const points: Point[] = []
  const passes = 14

  // Slightly diagonal zig-zag sweeps from top to bottom.
  for (let pass = 0; pass <= passes; pass += 1) {
    const baseY = pass / passes
    const goingRight = pass % 2 === 0
    const steps = 6

    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps
      const x = goingRight ? -0.05 + t * 1.1 : 1.05 - t * 1.1
      const wobble = Math.sin(t * Math.PI * 2 + pass * 1.3) * 0.018
      const y = baseY + wobble + (goingRight ? t * 0.015 : -t * 0.015)
      points.push({ x, y })
    }
  }

  return {
    points,
    widthRatio: 0.145,
  }
}

function sampleColor(
  pixelData: Uint8ClampedArray,
  width: number,
  height: number,
  normX: number,
  normY: number,
): string {
  const x = Math.max(0, Math.min(width - 1, Math.round(normX * (width - 1))))
  const y = Math.max(0, Math.min(height - 1, Math.round(normY * (height - 1))))
  const offset = (y * width + x) * 4
  const r = pixelData[offset]
  const g = pixelData[offset + 1]
  const b = pixelData[offset + 2]
  return `rgb(${r}, ${g}, ${b})`
}

function drawDrawingTool(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  dpr: number,
  isColoring: boolean,
  brushColor: string,
) {
  ctx.save()
  ctx.translate(tipX, tipY)
  ctx.rotate(isColoring ? -0.45 : -0.62)

  const s = dpr

  // Soft shadow on paper
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
  ctx.beginPath()
  ctx.ellipse(-22 * s, 6 * s, 26 * s, 4.2 * s, 0.08, 0, Math.PI * 2)
  ctx.fill()

  if (isColoring) {
    // Wider flat paintbrush bristles dipped in the live sampled portrait color
    ctx.fillStyle = brushColor
    ctx.beginPath()
    ctx.moveTo(2 * s, -4 * s)
    ctx.lineTo(2 * s, 4 * s)
    ctx.quadraticCurveTo(-8 * s, 9.5 * s, -17 * s, 7.5 * s)
    ctx.lineTo(-17 * s, -7.5 * s)
    ctx.quadraticCurveTo(-8 * s, -9.5 * s, 2 * s, -4 * s)
    ctx.closePath()
    ctx.fill()

    // Bristle texture lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)'
    ctx.lineWidth = 1 * s
    for (const offset of [-3.5, 0, 3.5]) {
      ctx.beginPath()
      ctx.moveTo(-1 * s, offset * s)
      ctx.lineTo(-16 * s, offset * 1.15 * s)
      ctx.stroke()
    }

    // Metallic ferrule
    const ferruleGrad = ctx.createLinearGradient(-29 * s, -7 * s, -29 * s, 7 * s)
    ferruleGrad.addColorStop(0, '#eef0f3')
    ferruleGrad.addColorStop(0.5, '#b8bcc4')
    ferruleGrad.addColorStop(1, '#7c818c')
    ctx.fillStyle = ferruleGrad
    ctx.fillRect(-29 * s, -7 * s, 12 * s, 14 * s)

    // Lacquer brush handle
    const handleGradient = ctx.createLinearGradient(-86 * s, -6 * s, -86 * s, 6 * s)
    handleGradient.addColorStop(0, '#444852')
    handleGradient.addColorStop(0.35, '#191b20')
    handleGradient.addColorStop(1, '#08080a')
    ctx.fillStyle = handleGradient
    ctx.beginPath()
    ctx.roundRect(-86 * s, -5.8 * s, 57 * s, 11.6 * s, 4 * s)
    ctx.fill()
  } else {
    // Fineliner nib tip
    ctx.fillStyle = '#111111'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-9 * s, -3.2 * s)
    ctx.lineTo(-9 * s, 3.2 * s)
    ctx.closePath()
    ctx.fill()

    // Silver collar
    ctx.fillStyle = '#d4d6db'
    ctx.fillRect(-16 * s, -3.8 * s, 7 * s, 7.6 * s)

    // Black pen barrel
    const barrelGradient = ctx.createLinearGradient(-56 * s, -5 * s, -56 * s, 5 * s)
    barrelGradient.addColorStop(0, '#3a3d45')
    barrelGradient.addColorStop(0.35, '#141518')
    barrelGradient.addColorStop(1, '#050506')
    ctx.fillStyle = barrelGradient
    ctx.beginPath()
    ctx.roundRect(-62 * s, -4.5 * s, 46 * s, 9 * s, 2.5 * s)
    ctx.fill()

    // Metallic clip accent
    ctx.fillStyle = '#b9bcc4'
    ctx.fillRect(-52 * s, -5.5 * s, 16 * s, 1.8 * s)
  }

  ctx.restore()
}

export function SketchRevealScreen({ photo, onComplete, onCancel }: SketchRevealScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [phase, setPhase] = useState<SketchPhase>('sketching')
  const [secondsLeft, setSecondsLeft] = useState(
    Math.ceil((DRAW_DURATION_MS + COLOR_DURATION_MS) / 1000),
  )

  useEffect(() => {
    let active = true
    let animationFrameId = 0
    let doneTimerId = 0
    let loadedBitmap: ImageBitmap | null = null

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    void createImageBitmap(photo)
      .then((bitmap) => {
        if (!active) {
          bitmap.close()
          return
        }
        loadedBitmap = bitmap

        const canvas = canvasRef.current
        if (!canvas) {
          onComplete()
          return
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const rect = canvas.getBoundingClientRect()
        const cssWidth = rect.width > 0 ? rect.width : 430
        const cssHeight = rect.height > 0 ? rect.height : Math.round(cssWidth * 1.25)
        const width = Math.round(cssWidth * dpr)
        const height = Math.round(cssHeight * dpr)
        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext('2d')
        if (!ctx) {
          onComplete()
          return
        }

        if (reducedMotion) {
          drawImageCover(ctx, bitmap, width, height)
          setPhase('revealing')
          setSecondsLeft(0)
          doneTimerId = window.setTimeout(() => {
            if (active) {
              onComplete()
            }
          }, 300)
          return
        }

        const strokes = extractPortraitStrokes(bitmap)
        const totalSegments = strokes.reduce((sum, stroke) => sum + stroke.points.length - 1, 0)

        if (totalSegments <= 0) {
          drawImageCover(ctx, bitmap, width, height)
          setPhase('revealing')
          setSecondsLeft(0)
          doneTimerId = window.setTimeout(() => {
            if (active) {
              onComplete()
            }
          }, 600)
          return
        }

        // Sample source bitmap pixels for live brush bristle color.
        const sampleCanvas = document.createElement('canvas')
        sampleCanvas.width = ANALYSIS_WIDTH
        sampleCanvas.height = ANALYSIS_HEIGHT
        const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true })
        if (!sampleCtx) {
          drawImageCover(ctx, bitmap, width, height)
          onComplete()
          return
        }
        drawImageCover(sampleCtx, bitmap, ANALYSIS_WIDTH, ANALYSIS_HEIGHT)
        const sourcePixels = sampleCtx.getImageData(0, 0, ANALYSIS_WIDTH, ANALYSIS_HEIGHT).data

        // Cached ink canvas (white paper + black ink outlines).
        const inkCanvas = document.createElement('canvas')
        inkCanvas.width = width
        inkCanvas.height = height
        const inkCtx = inkCanvas.getContext('2d')

        // Mask + composited color layer for smooth continuous brush painting.
        const maskCanvas = document.createElement('canvas')
        maskCanvas.width = width
        maskCanvas.height = height
        const maskCtx = maskCanvas.getContext('2d')

        const colorLayerCanvas = document.createElement('canvas')
        colorLayerCanvas.width = width
        colorLayerCanvas.height = height
        const colorLayerCtx = colorLayerCanvas.getContext('2d')

        if (!inkCtx || !maskCtx || !colorLayerCtx) {
          drawImageCover(ctx, bitmap, width, height)
          onComplete()
          return
        }

        const paintingPath = createPaintingPath()
        const pathPts = paintingPath.points
        const totalPathSegments = pathPts.length - 1

        const colorStartMs = DRAW_DURATION_MS
        const revealStartMs = DRAW_DURATION_MS + COLOR_DURATION_MS
        const totalDuration = revealStartMs + REVEAL_DURATION_MS
        const startTime = performance.now()
        let lastSecond = Math.ceil(revealStartMs / 1000)
        let currentPhase: SketchPhase = 'sketching'
        let inkCached = false

        const renderInk = (targetCtx: CanvasRenderingContext2D, targetSegments: number) => {
          targetCtx.clearRect(0, 0, width, height)
          targetCtx.fillStyle = '#ffffff'
          targetCtx.fillRect(0, 0, width, height)

          targetCtx.lineCap = 'round'
          targetCtx.lineJoin = 'round'
          targetCtx.strokeStyle = '#111111'

          let drawnSegments = 0
          let penTip: Point | null = null

          for (const stroke of strokes) {
            if (drawnSegments >= targetSegments) {
              break
            }

            const pts = stroke.points
            targetCtx.beginPath()
            targetCtx.lineWidth = stroke.lineWidth * dpr
            targetCtx.moveTo(pts[0].x * width, pts[0].y * height)

            for (let i = 1; i < pts.length; i += 1) {
              if (drawnSegments >= targetSegments) {
                break
              }
              const prev = pts[i - 1]
              const curr = pts[i]
              const midX = ((prev.x + curr.x) / 2) * width
              const midY = ((prev.y + curr.y) / 2) * height
              targetCtx.quadraticCurveTo(prev.x * width, prev.y * height, midX, midY)
              penTip = curr
              drawnSegments += 1
            }
            targetCtx.stroke()
          }

          return penTip
        }

        const renderFrame = (now: number) => {
          if (!active) {
            return
          }

          const elapsed = now - startTime
          const remainingSeconds = Math.max(0, Math.ceil((revealStartMs - elapsed) / 1000))
          if (remainingSeconds !== lastSecond) {
            lastSecond = remainingSeconds
            setSecondsLeft(remainingSeconds)
          }

          if (elapsed < colorStartMs) {
            const drawProgress = Math.min(1, elapsed / DRAW_DURATION_MS)
            const targetSegments = Math.floor(drawProgress * totalSegments)
            const penTip = renderInk(ctx, targetSegments)

            if (penTip && drawProgress < 1) {
              drawDrawingTool(ctx, penTip.x * width, penTip.y * height, dpr, false, '#111111')
            }
          } else if (elapsed < revealStartMs) {
            if (!inkCached) {
              renderInk(inkCtx, totalSegments)
              inkCached = true
            }
            if (currentPhase !== 'coloring') {
              currentPhase = 'coloring'
              setPhase('coloring')
            }

            const colorProgress = Math.min(1, (elapsed - colorStartMs) / COLOR_DURATION_MS)
            const exactPos = colorProgress * totalPathSegments
            const segIndex = Math.min(totalPathSegments - 1, Math.floor(exactPos))
            const segFrac = exactPos - segIndex

            const currStart = pathPts[segIndex]
            const currEnd = pathPts[segIndex + 1]
            const brushTip: Point = {
              x: currStart.x + (currEnd.x - currStart.x) * segFrac,
              y: currStart.y + (currEnd.y - currStart.y) * segFrac,
            }

            // Redraw continuous brush sweep mask up to the exact interpolated tip.
            maskCtx.clearRect(0, 0, width, height)
            maskCtx.lineCap = 'round'
            maskCtx.lineJoin = 'round'
            maskCtx.strokeStyle = '#000000'
            maskCtx.lineWidth = paintingPath.widthRatio * width
            maskCtx.beginPath()
            maskCtx.moveTo(pathPts[0].x * width, pathPts[0].y * height)
            for (let i = 1; i <= segIndex; i += 1) {
              maskCtx.lineTo(pathPts[i].x * width, pathPts[i].y * height)
            }
            maskCtx.lineTo(brushTip.x * width, brushTip.y * height)
            maskCtx.stroke()

            // Clip full-color portrait strictly inside the painted brush sweep.
            colorLayerCtx.globalCompositeOperation = 'source-over'
            colorLayerCtx.clearRect(0, 0, width, height)
            colorLayerCtx.drawImage(maskCanvas, 0, 0)
            colorLayerCtx.globalCompositeOperation = 'source-in'
            drawImageCover(colorLayerCtx, bitmap, width, height)
            colorLayerCtx.globalCompositeOperation = 'source-over'

            // Draw ink paper -> painted color -> subtle ink lines on top (multiply) so it looks colored in.
            ctx.clearRect(0, 0, width, height)
            ctx.drawImage(inkCanvas, 0, 0)
            ctx.drawImage(colorLayerCanvas, 0, 0)
            ctx.save()
            ctx.globalCompositeOperation = 'multiply'
            ctx.globalAlpha = 0.55 * (1 - colorProgress * 0.45)
            ctx.drawImage(inkCanvas, 0, 0)
            ctx.restore()

            const clampedX = Math.max(0, Math.min(1, brushTip.x))
            const clampedY = Math.max(0, Math.min(1, brushTip.y))
            const liveColor = sampleColor(
              sourcePixels,
              ANALYSIS_WIDTH,
              ANALYSIS_HEIGHT,
              clampedX,
              clampedY,
            )

            drawDrawingTool(ctx, clampedX * width, clampedY * height, dpr, true, liveColor)
          } else {
            if (!inkCached) {
              renderInk(inkCtx, totalSegments)
              inkCached = true
            }
            if (currentPhase !== 'revealing') {
              currentPhase = 'revealing'
              setPhase('revealing')
            }

            const revealProgress = Math.min(1, (elapsed - revealStartMs) / REVEAL_DURATION_MS)
            ctx.clearRect(0, 0, width, height)
            ctx.drawImage(colorLayerCanvas, 0, 0)
            ctx.save()
            ctx.globalAlpha = revealProgress
            drawImageCover(ctx, bitmap, width, height)
            ctx.restore()
          }

          if (elapsed < totalDuration) {
            animationFrameId = window.requestAnimationFrame(renderFrame)
          } else {
            doneTimerId = window.setTimeout(() => {
              if (active) {
                onComplete()
              }
            }, 250)
          }
        }

        animationFrameId = window.requestAnimationFrame(renderFrame)
      })
      .catch(() => {
        if (active) {
          onComplete()
        }
      })

    return () => {
      active = false
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId)
      }
      if (doneTimerId) {
        window.clearTimeout(doneTimerId)
      }
      if (loadedBitmap) {
        loadedBitmap.close()
      }
    }
  }, [onComplete, photo])

  const badgeLabel =
    phase === 'sketching'
      ? `SKETCHING · ${secondsLeft}S`
      : phase === 'coloring'
        ? `COLOURING · ${secondsLeft}S`
        : 'FINAL CARICATURE'

  const statusDescription =
    phase === 'sketching'
      ? 'Sketching random hand-drawn ink outlines across your caricature (10s).'
      : phase === 'coloring'
        ? 'Sweeping the paintbrush across the ink sketch to colour it in (5s).'
        : 'Adding final polish to your caricature portrait.'

  return (
    <main className="flow-screen sketch-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
        <span className="flow-step"><i /> INK &amp; COLOUR STUDIO</span>
      </header>
      <div className="sketch-content">
        <div className="sketch-stage">
          <canvas
            ref={canvasRef}
            className="sketch-canvas"
            aria-label="Hand-drawn ink sketch and brush colouring animation of your caricature"
          />
          <span className="ai-sample-label">{badgeLabel}</span>
        </div>
        <section className="flow-panel sketch-panel">
          <p className="eyebrow">INK TO COLOUR</p>
          <h1>
            {phase === 'coloring' ? (
              <>Colouring your<br /><span>caricature.</span></>
            ) : (
              <>Drawing your<br /><span>sketch.</span></>
            )}
          </h1>
          <p className="flow-description" role="status">{statusDescription}</p>
          <div className="sketch-actions">
            <button className="button button-dark" onClick={onComplete} type="button">
              Reveal now
              <span className="button-arrow" aria-hidden="true">→</span>
            </button>
            <button className="button button-light" onClick={onCancel} type="button">
              Retake photo
            </button>
          </div>
        </section>
      </div>
      <footer className="flow-footer">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</footer>
    </main>
  )
}
