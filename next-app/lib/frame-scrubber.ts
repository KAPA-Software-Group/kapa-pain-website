/**
 * Scroll-scrubbed image sequence on a canvas, built to stay smooth:
 *
 * - Frames download in the background, coarse-to-fine, so a usable frame for
 *   any scroll position exists within the first few requests.
 * - Decoding happens off the main thread (createImageBitmap). Drawing a frame
 *   is then a plain blit, never a synchronous image decode mid-scroll.
 * - Only frames near the current position (plus a sparse set of "anchor"
 *   frames) stay decoded, cropped to the visible region, so memory is bounded
 *   on phones.
 * - The canvas is only redrawn when the frame actually changes.
 */

export type FrameScrubberOptions = {
  canvas: HTMLCanvasElement
  /** One URL per frame, in playback order. */
  urls: string[]
  /**
   * Same frames in a more widely supported format. If any frame from
   * `urls` fails to load or decode, every frame not yet shown switches
   * to these.
   */
  fallbackUrls?: string[]
  /** Pixel size of the source frames. */
  sourceWidth: number
  sourceHeight: number
  /** Upper bound for the canvas backing-store width. */
  maxCanvasWidth?: number
  /** Keep every Nth frame decoded at all times. */
  anchorEvery?: number
  /** Keep this many frames either side of the current one decoded. */
  windowRadius?: number
  /** Called once, when the first frame has been painted. */
  onFirstFrame?: () => void
}

export type FrameScrubber = {
  /** Begin downloading frames (idempotent). */
  start: () => void
  /** Show the frame for progress 0..1 (nearest decoded frame is drawn). */
  setProgress: (progress: number) => void
  /** Whether the canvas is on screen; off-screen it keeps only anchors. */
  setActive: (active: boolean) => void
  /** Re-measure the canvas after a layout change. */
  resize: () => void
  destroy: () => void
}

type Crop = { sx: number; sy: number; sw: number; sh: number }

type Frame = {
  source: CanvasImageSource
  /** True when `source` already holds only the cropped region. */
  cropped: boolean
  crop: Crop
  generation: number
  close: () => void
}

const FETCH_CONCURRENCY = 4
const DECODE_CONCURRENCY = 2
// Re-crop only when the canvas shape changes by more than this.
const ASPECT_TOLERANCE = 0.02

function coarseToFine(n: number) {
  const order: number[] = []
  const seen = new Uint8Array(n)
  const push = (i: number) => {
    if (i >= 0 && i < n && !seen[i]) {
      seen[i] = 1
      order.push(i)
    }
  }
  push(0)
  push(n - 1)
  for (let step = 32; step >= 1; step = step >> 1) {
    for (let i = 0; i < n; i += step) push(i)
  }
  return order
}

async function decodeFrame(
  blob: Blob,
  crop: Crop,
  generation: number
): Promise<Frame> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(
        blob,
        crop.sx,
        crop.sy,
        crop.sw,
        crop.sh
      )
      return {
        source: bitmap,
        cropped: true,
        crop,
        generation,
        close: () => bitmap.close(),
      }
    } catch {
      // Older engines lack the cropping overload; fall through.
    }
    try {
      const bitmap = await createImageBitmap(blob)
      return {
        source: bitmap,
        cropped: false,
        crop,
        generation,
        close: () => bitmap.close(),
      }
    } catch {
      // Fall through to <img>.
    }
  }

  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.decoding = "async"
  img.src = url
  await img.decode()
  return {
    source: img,
    cropped: false,
    crop,
    generation,
    close: () => URL.revokeObjectURL(url),
  }
}

export function createFrameScrubber(options: FrameScrubberOptions): FrameScrubber {
  const { canvas, urls, sourceWidth, sourceHeight } = options
  const n = urls.length
  const maxCanvasWidth = options.maxCanvasWidth ?? 1600
  const anchorEvery = Math.max(1, options.anchorEvery ?? 8)
  const windowRadius = Math.max(0, options.windowRadius ?? 8)

  const blobs: (Blob | undefined)[] = new Array(n)
  // 0 = not requested, 1 = in flight, 2 = ready, 3 = failed
  const fetchState = new Uint8Array(n)
  // Which list each frame was fetched from: 0 = urls, 1 = fallbackUrls.
  const fetchedFrom = new Uint8Array(n)
  let useFallback = false
  const decoding = new Uint8Array(n)
  const frames: (Frame | undefined)[] = new Array(n)
  const loadOrder = coarseToFine(n)

  let ctx: CanvasRenderingContext2D | null = null
  let crop: Crop = { sx: 0, sy: 0, sw: sourceWidth, sh: sourceHeight }
  let cropAspect = 0
  let generation = 0
  let target = 0
  let drawnIndex = -1
  let drawnGeneration = -1
  let needsRedraw = true
  let active = false
  let started = false
  let disposed = false
  let painted = false
  let fetchesInFlight = 0
  let decodesInFlight = 0
  let orderCursor = 0

  const isAnchor = (i: number) => i % anchorEvery === 0 || i === n - 1
  const isWanted = (i: number) =>
    isAnchor(i) || (active && Math.abs(i - target) <= windowRadius)

  const draw = () => {
    if (disposed || !ctx) return
    // Nearest decoded frame to the target.
    let found = -1
    for (let d = 0; d < n; d++) {
      const lo = target - d
      const hi = target + d
      if (lo >= 0 && frames[lo]) {
        found = lo
        break
      }
      if (hi < n && frames[hi]) {
        found = hi
        break
      }
      if (lo < 0 && hi >= n) break
    }
    if (found < 0) return
    const frame = frames[found]!
    if (
      !needsRedraw &&
      found === drawnIndex &&
      frame.generation === drawnGeneration
    ) {
      return
    }
    if (frame.cropped) {
      ctx.drawImage(frame.source, 0, 0, canvas.width, canvas.height)
    } else {
      const c = frame.crop
      ctx.drawImage(
        frame.source,
        c.sx,
        c.sy,
        c.sw,
        c.sh,
        0,
        0,
        canvas.width,
        canvas.height
      )
    }
    drawnIndex = found
    drawnGeneration = frame.generation
    needsRedraw = false
    if (!painted) {
      painted = true
      options.onFirstFrame?.()
    }
  }

  const evict = () => {
    for (let i = 0; i < n; i++) {
      const frame = frames[i]
      if (frame && !isWanted(i)) {
        frame.close()
        frames[i] = undefined
      }
    }
  }

  // Primary format failed: refetch everything not yet decoded from the
  // fallback list. Returns false when there is no fallback to use.
  const switchToFallback = () => {
    if (!options.fallbackUrls) return false
    if (!useFallback) {
      useFallback = true
      for (let i = 0; i < n; i++) {
        if (!frames[i] && !decoding[i] && fetchState[i] !== 1) {
          fetchState[i] = 0
          blobs[i] = undefined
        }
      }
      orderCursor = 0
    }
    return true
  }

  const pumpDecode = () => {
    if (disposed) return
    while (decodesInFlight < DECODE_CONCURRENCY) {
      // Nearest wanted frame to the target that has data but is not decoded
      // for the current crop.
      let pick = -1
      for (let d = 0; d < n && pick < 0; d++) {
        const lo = target - d
        const hi = target + d
        const candidates = d === 0 ? [lo] : [lo, hi]
        for (const i of candidates) {
          if (i < 0 || i >= n) continue
          if (decoding[i] || fetchState[i] !== 2 || !isWanted(i)) continue
          const frame = frames[i]
          if (frame && frame.generation === generation) continue
          pick = i
          break
        }
      }
      if (pick < 0) return

      const i = pick
      const blob = blobs[i]!
      const decodeGeneration = generation
      decoding[i] = 1
      decodesInFlight++
      decodeFrame(blob, crop, decodeGeneration)
        .then((frame) => {
          decoding[i] = 0
          decodesInFlight--
          if (disposed || decodeGeneration !== generation || !isWanted(i)) {
            frame.close()
          } else {
            frames[i]?.close()
            frames[i] = frame
            draw()
          }
          pumpDecode()
        })
        .catch(() => {
          decoding[i] = 0
          decodesInFlight--
          blobs[i] = undefined
          // Retry this frame in the fallback format if we have one.
          fetchState[i] = fetchedFrom[i] === 0 && switchToFallback() ? 0 : 3
          pumpDecode()
          pumpFetch()
        })
    }
  }

  const nextToFetch = () => {
    // Frames around the current position first, then the coarse-to-fine queue.
    for (let d = 0; d <= windowRadius; d++) {
      const lo = target - d
      const hi = target + d
      if (lo >= 0 && fetchState[lo] === 0) return lo
      if (hi < n && fetchState[hi] === 0) return hi
    }
    while (orderCursor < loadOrder.length) {
      const i = loadOrder[orderCursor]
      if (fetchState[i] === 0) return i
      orderCursor++
    }
    return -1
  }

  const pumpFetch = () => {
    if (disposed || !started) return
    while (fetchesInFlight < FETCH_CONCURRENCY) {
      const i = nextToFetch()
      if (i < 0) return
      fetchState[i] = 1
      fetchesInFlight++
      const fromFallback = useFallback && options.fallbackUrls ? 1 : 0
      fetchedFrom[i] = fromFallback
      fetch(fromFallback ? options.fallbackUrls![i] : urls[i], {
        priority: i === 0 ? "high" : "low",
      } as RequestInit)
        .then((res) => {
          if (!res.ok) throw new Error(`frame ${i}: ${res.status}`)
          return res.blob()
        })
        .then((blob) => {
          fetchesInFlight--
          if (disposed) return
          blobs[i] = blob
          fetchState[i] = 2
          pumpDecode()
          pumpFetch()
        })
        .catch(() => {
          fetchesInFlight--
          fetchState[i] = fetchedFrom[i] === 0 && switchToFallback() ? 0 : 3
          pumpFetch()
        })
    }
  }

  const resize = () => {
    if (disposed) return
    const cw = canvas.clientWidth
    const ch = canvas.clientHeight
    if (cw <= 0 || ch <= 0) return

    // Region of the source that a "cover" fit would show.
    const aspect = cw / ch
    const sourceAspect = sourceWidth / sourceHeight
    let sw = sourceWidth
    let sh = sourceHeight
    if (aspect < sourceAspect) sw = Math.round(sourceHeight * aspect)
    else sh = Math.round(sourceWidth / aspect)
    sw = Math.max(1, Math.min(sourceWidth, sw))
    sh = Math.max(1, Math.min(sourceHeight, sh))

    if (
      cropAspect === 0 ||
      Math.abs(aspect - cropAspect) / cropAspect > ASPECT_TOLERANCE
    ) {
      cropAspect = aspect
      crop = {
        sx: Math.round((sourceWidth - sw) / 2),
        sy: Math.round((sourceHeight - sh) / 2),
        sw,
        sh,
      }
      // Existing frames stay drawable until their replacements decode.
      generation++
    }

    // No point allocating far more pixels than the cropped source holds.
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.max(
      1,
      Math.round(Math.min(cw * dpr, maxCanvasWidth, crop.sw * 1.5))
    )
    const height = Math.max(1, Math.round(width / aspect))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    if (!ctx) ctx = canvas.getContext("2d", { alpha: false })
    if (ctx) {
      // Frames are usually stretched to fill the screen: use the best resampling.
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = "high"
    }
    needsRedraw = true
    draw()
    pumpDecode()
  }

  resize()

  return {
    start() {
      if (started || disposed) return
      started = true
      pumpFetch()
    },
    setProgress(progress) {
      if (disposed) return
      const next = Math.max(
        0,
        Math.min(n - 1, Math.round(progress * (n - 1)))
      )
      if (next !== target) {
        target = next
        evict()
        pumpDecode()
        pumpFetch()
      }
      draw()
    },
    setActive(next) {
      if (disposed || next === active) return
      active = next
      evict()
      pumpDecode()
    },
    resize,
    destroy() {
      disposed = true
      for (let i = 0; i < n; i++) {
        frames[i]?.close()
        frames[i] = undefined
        blobs[i] = undefined
      }
      ctx = null
    },
  }
}
