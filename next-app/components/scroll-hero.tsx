"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { preload } from "react-dom"
import { createFrameScrubber } from "@/lib/frame-scrubber"

const FRAME_COUNT = 197
// AVIF keeps the sky detail at about half the size of WebP; WebP is the
// fallback for browsers that cannot decode it.
const FRAME_PATH = (i: number, ext: "avif" | "webp" = "avif") =>
  `/media/hero-sunset-frames/f${String(i).padStart(3, "0")}.${ext}`
const FRAME_WIDTH = 1280
const FRAME_HEIGHT = 720
const SCRUB_LERP = 0.3

const CLOUD_FADE_START = 0.42
const CLOUD_FADE_END = 0.58

const CARE_DISCIPLINES = [
  "Interventional Radiology",
  "Chronic Pain Specialists",
  "Orthopaedic Surgeons",
]

type ScrollHeroProps = { className?: string }

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function ScrollHero({ className = "" }: ScrollHeroProps) {
  // Fetch the opening frame with the page itself so the hero never shows
  // an empty box while the script and the rest of the frames load.
  preload(FRAME_PATH(1, "avif"), {
    as: "image",
    type: "image/avif",
    fetchPriority: "high",
  })
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayARef = useRef<HTMLDivElement | null>(null)
  const overlayBRef = useRef<HTMLDivElement | null>(null)
  const targetRef = useRef(0)
  const currentRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const [mounted, setMounted] = useState(false)
  const [introIn, setIntroIn] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let disposed = false
    let inView = true
    let lastCloud = -1

    // Phones and data-saver connections get a lighter sequence.
    const mobile = window.matchMedia("(max-width: 768px)").matches
    const saveData =
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData === true
    const stride = saveData ? 4 : mobile ? 2 : 1
    const frameNumbers: number[] = []
    for (let i = 0; i < FRAME_COUNT; i += stride) frameNumbers.push(i + 1)
    if ((FRAME_COUNT - 1) % stride !== 0) frameNumbers.push(FRAME_COUNT)
    const urls = frameNumbers.map((n) => FRAME_PATH(n, "avif"))
    const fallbackUrls = frameNumbers.map((n) => FRAME_PATH(n, "webp"))

    const scrubber = createFrameScrubber({
      canvas,
      urls,
      fallbackUrls,
      sourceWidth: FRAME_WIDTH,
      maxCanvasWidth: 2560,
      sourceHeight: FRAME_HEIGHT,
      anchorEvery: mobile ? 6 : 8,
      windowRadius: mobile ? 5 : 8,
      onFirstFrame: () => {
        if (disposed) return
        setMounted(true)
        requestAnimationFrame(() => setIntroIn(true))
      },
    })
    scrubber.setActive(true)
    scrubber.start()

    const computeProgress = () => {
      const rect = container.getBoundingClientRect()
      const scrubLength = rect.height - window.innerHeight
      if (scrubLength <= 0) return 0
      return Math.max(0, Math.min(1, -rect.top / scrubLength))
    }

    // Plain cross-fade between the two headlines; styles are only touched
    // when the value actually changes.
    const applyOverlays = (p: number) => {
      const cloud =
        Math.round(smoothstep(CLOUD_FADE_START, CLOUD_FADE_END, p) * 200) / 200
      if (cloud === lastCloud) return
      lastCloud = cloud
      const a = overlayARef.current
      const b = overlayBRef.current
      if (a) {
        a.style.opacity = String(1 - cloud)
        a.style.pointerEvents = cloud > 0.5 ? "none" : "auto"
        a.style.visibility = cloud >= 1 ? "hidden" : "visible"
        a.classList.toggle("sh-phase-active", cloud < 0.05)
      }
      if (b) {
        b.style.opacity = String(cloud)
        b.style.pointerEvents = cloud > 0.5 ? "auto" : "none"
        b.style.visibility = cloud <= 0 ? "hidden" : "visible"
        b.classList.toggle("sh-phase-active", cloud > 0.95)
      }
    }

    const render = (p: number) => {
      scrubber.setProgress(p)
      applyOverlays(p)
    }

    const tick = () => {
      rafRef.current = null
      if (disposed) return
      const delta = targetRef.current - currentRef.current
      if (Math.abs(delta) > 0.0005) {
        currentRef.current += delta * SCRUB_LERP
        render(currentRef.current)
        rafRef.current = window.requestAnimationFrame(tick)
      } else {
        currentRef.current = targetRef.current
        render(currentRef.current)
      }
    }

    const wake = () => {
      if (disposed) return
      targetRef.current = computeProgress()
      if (lastCloud < 0) {
        currentRef.current = targetRef.current
        render(currentRef.current)
        return
      }
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(tick)
      }
    }

    // Off screen there is nothing to update, so scroll events are ignored.
    const onScroll = () => {
      if (inView) wake()
    }
    const onResize = () => {
      scrubber.resize()
      wake()
    }

    const viewObserver = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      scrubber.setActive(inView)
      wake()
    })
    viewObserver.observe(container)

    wake()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    window.addEventListener("pageshow", onResize)
    return () => {
      disposed = true
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      viewObserver.disconnect()
      scrubber.destroy()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("pageshow", onResize)
    }
  }, [])

  return (
    <section
      ref={containerRef}
      className={`sh-root relative w-full ${className}`}
      style={{ height: "calc(400 * var(--u-vh))", zIndex: 0 }}
    >
      <div
        className="sticky top-0 h-[calc(100*var(--u-vh))] w-full overflow-hidden bg-[#2b1c2c]"
        style={{
          // Opening frame as a plain background: visible on first paint,
          // before any JavaScript runs. The canvas draws over it.
          backgroundImage: `image-set(url("${FRAME_PATH(1, "avif")}") type("image/avif"), url("${FRAME_PATH(1, "webp")}") type("image/webp"))`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          style={{
            display: "block",
            opacity: mounted ? 1 : 0,
            transition: "opacity 500ms ease-out",
            willChange: "opacity",
          }}
        />


        {/* ─────────────── PHASE A - Where precision meets care ─────────────── */}
        <div
          ref={overlayARef}
          className={`sh-overlay sh-phase-a ${introIn ? "sh-in" : ""}`}
        >
          <div className="sh-intro">
            <h1 className="sh-headline sh-fade-up">
              Where precision meets care.
            </h1>
            <p className="sh-sub sh-fade-up">
              Evidence-based pain management delivered by a multidisciplinary
              team of specialists. Covered by OHIP when referred.
            </p>
            <div className="sh-actions sh-fade-up">
              <Link href="/contact-us" className="sh-btn-primary">
                Request a consultation
              </Link>
              <a href="#specialties" className="sh-btn-ghost">
                Our treatments
              </a>
            </div>
          </div>
        </div>

        {/* ─────────────── PHASE B - Pain is complex ─────────────── */}
        <div
          ref={overlayBRef}
          className="sh-overlay sh-phase-b"
          style={{ opacity: 0 }}
        >
          <div className="sh-b-center">
            <p className="sh-b-eyebrow">A multidisciplinary practice</p>
            <h2 className="sh-portal-h">
              Pain is complex.
            </h2>
            <p className="sh-bridge">We make the path clear.</p>
          </div>

          <ul className="sh-disciplines">
            {CARE_DISCIPLINES.map((d) => (
              <li key={d} className="sh-discipline">
                {d}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <style jsx>{`
        :global(:root) {
          --sh-cream: #f6efe3;
          --sh-cream-soft: rgba(246, 239, 227, 0.82);
          --sh-ink: #1a140e;
        }

        .sh-overlay {
          position: absolute;
          inset: 0;
          display: grid;
          padding: clamp(32px, calc(4.5 * var(--u-vw)), 64px) clamp(24px, calc(5.5 * var(--u-vw)), 96px);
          color: var(--sh-cream);
          font-family: var(--font-ui), var(--font-sans), system-ui, sans-serif;
          will-change: opacity;
        }

        /* ── Phase A: one quiet column, bottom left ── */
        .sh-phase-a {
          align-items: end;
        }
        .sh-phase-a::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          /* Even tint over the whole video, plus extra shade behind the
             text in the lower left so it reads clearly on the bright sky. */
          background:
            linear-gradient(
              0deg,
              rgba(10, 8, 6, 0.78) 0%,
              rgba(10, 8, 6, 0.45) 45%,
              rgba(10, 8, 6, 0.3) 100%
            ),
            linear-gradient(
              90deg,
              rgba(10, 8, 6, 0.4) 0%,
              rgba(10, 8, 6, 0) 65%
            );
        }
        .sh-phase-a,
        .sh-phase-b {
          isolation: isolate;
        }
        .sh-intro {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          max-width: 58rem;
          padding-bottom: clamp(20px, calc(5 * var(--u-vh)), 56px);
        }
        /* Headlines use the same serif as the care-pathway step titles. */
        .sh-headline {
          margin: 0;
          font-family: var(--font-display), var(--font-serif), Georgia, serif;
          font-size: clamp(48px, min(calc(6.2 * var(--u-vw)), calc(11.5 * var(--u-vh))), 100px);
          font-weight: 500;
          line-height: 1.02;
          letter-spacing: -0.035em;
          text-wrap: balance;
          color: var(--sh-cream);
        }
        .sh-sub {
          margin: clamp(18px, calc(2.6 * var(--u-vh)), 28px) 0 0;
          max-width: 42ch;
          font-size: clamp(20px, calc(0.6 * var(--u-vw)) + 17px, 27px);
          font-weight: 500;
          line-height: 1.45;
          color: rgba(246, 239, 227, 0.94);
        }
        .sh-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: clamp(22px, calc(3.4 * var(--u-vh)), 34px);
        }
        .sh-actions :global(.sh-btn-primary),
        .sh-actions :global(.sh-btn-ghost) {
          display: inline-flex;
          align-items: center;
          min-height: 60px;
          padding: 0 30px;
          border-radius: 4px;
          font-size: 19px;
          font-weight: 600;
          line-height: 1;
          text-decoration: none;
          transition:
            background 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }
        .sh-actions :global(.sh-btn-primary) {
          background: var(--sh-cream);
          color: var(--sh-ink);
        }
        .sh-actions :global(.sh-btn-primary:hover) {
          background: #ffffff;
        }
        .sh-actions :global(.sh-btn-ghost) {
          border: 1.5px solid rgba(246, 239, 227, 0.7);
          background: rgba(26, 20, 14, 0.28);
          color: var(--sh-cream);
        }
        .sh-actions :global(.sh-btn-ghost:hover) {
          border-color: var(--sh-cream);
          background: rgba(26, 20, 14, 0.45);
        }
        .sh-actions :global(.sh-btn-primary:focus-visible),
        .sh-actions :global(.sh-btn-ghost:focus-visible) {
          outline: 2px solid var(--sh-cream);
          outline-offset: 3px;
        }

        /* Gentle fade on first load */
        .sh-fade-up {
          opacity: 0;
          transition: opacity 700ms ease-out;
        }
        .sh-intro .sh-fade-up:nth-child(2) {
          transition-delay: 120ms;
        }
        .sh-intro .sh-fade-up:nth-child(3) {
          transition-delay: 240ms;
        }
        .sh-in .sh-fade-up {
          opacity: 1;
        }

        /* ── Phase B: centred statement ── */
        .sh-phase-b {
          grid-template-rows: 1fr auto;
          align-items: center;
        }
        .sh-phase-b::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          background: rgba(10, 8, 6, 0.62);
        }
        .sh-b-center {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 0 16px;
        }
        .sh-b-eyebrow {
          margin: 0 0 clamp(14px, calc(2.2 * var(--u-vh)), 22px);
          font-size: clamp(18px, calc(0.4 * var(--u-vw)) + 16px, 23px);
          font-weight: 600;
          color: rgba(246, 239, 227, 0.94);
        }
        .sh-portal-h {
          margin: 0;
          font-family: var(--font-display), var(--font-serif), Georgia, serif;
          font-size: clamp(54px, min(calc(7.4 * var(--u-vw)), calc(13 * var(--u-vh))), 124px);
          font-weight: 500;
          line-height: 1.02;
          letter-spacing: -0.035em;
          color: var(--sh-cream);
        }
        .sh-bridge {
          margin: clamp(16px, calc(2.4 * var(--u-vh)), 24px) 0 0;
          font-size: clamp(21px, calc(0.8 * var(--u-vw)) + 17px, 30px);
          font-weight: 500;
          line-height: 1.4;
          color: rgba(246, 239, 227, 0.94);
        }
        .sh-disciplines {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 8px 0;
          margin: 0;
          padding: 0 0 clamp(12px, calc(3 * var(--u-vh)), 32px);
          list-style: none;
          font-size: clamp(18px, calc(0.5 * var(--u-vw)) + 15px, 23px);
          font-weight: 600;
          color: rgba(246, 239, 227, 0.94);
        }
        .sh-discipline {
          display: inline-flex;
          align-items: center;
        }
        .sh-discipline + .sh-discipline::before {
          content: "";
          width: 4px;
          height: 4px;
          margin: 0 18px;
          border-radius: 50%;
          background: rgba(246, 239, 227, 0.5);
        }
        @media (max-width: 640px) {
          .sh-actions {
            gap: 8px;
          }
          .sh-actions :global(.sh-btn-primary),
          .sh-actions :global(.sh-btn-ghost) {
            flex: 1 1 100%;
            justify-content: center;
            min-height: 52px;
          }
          .sh-disciplines {
            flex-direction: column;
            align-items: center;
            gap: 6px;
          }
          .sh-discipline + .sh-discipline::before {
            display: none;
          }
        }
      `}</style>
    </section>
  )
}

export default ScrollHero
