"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { createFrameScrubber } from "@/lib/frame-scrubber"

const FRAME_COUNT = 149
// Full-HD frames: AVIF keeps the detail at a small size; WebP is the
// fallback for browsers that cannot decode it.
const FRAME_PATH = (i: number, ext: "avif" | "webp" = "avif") =>
  `/media/road-hd-frames/f${String(i).padStart(3, "0")}.${ext}`
const FRAME_WIDTH = 1920
const FRAME_HEIGHT = 1080
const SCRUB_LERP = 0.28
const SCRUB_SETTLE_EPSILON = 0.0005

// Five milestone stops, evenly tiled across the scrub. Each card owns a
// segment of progress with a small cross-fade overlap.
const MILESTONES = [
  {
    title: "GP referral",
    desc: "Ask your family physician for a referral. FOH EXEMPT",
    cta: { href: "/referrals", label: "Referral form" },
  },
  {
    title: "Initial consultation",
    desc: "A specialist reviews your history, symptoms, and imaging, without rush or assumptions. The conversation that should have happened sooner.",
  },
  {
    title: "Image-guided intervention",
    desc: "Image-guided intervention, regenerative therapy, and integrated care, delivered at the source, with millimetric precision.",
  },
  {
    title: "Multidisciplinary review",
    desc: "Your case is assessed across five specialties before any path is proposed. Five sets of eyes; one coherent plan.",
  },
  {
    title: "Monitoring & adjustment",
    desc: "Regular follow-ups track your progress and adjust your plan based on real outcomes. Care that doesn't end at the procedure.",
  },
].map((m, i, arr) => {
  // segment center; used for sidebar "is-passed" cue
  const t = (i + 0.5) / arr.length
  return { ...m, t }
})

// Which stop a given scrub progress belongs to. On desktop each stop owns an
// equal slice of the scroll; on mobile progress is set directly per stop.
function stepFromProgress(p: number, isMobile: boolean) {
  const n = MILESTONES.length
  if (isMobile) return Math.round(p * (n - 1))
  return Math.max(0, Math.min(n - 1, Math.floor(p * n + 0.0001)))
}

const CARD_FADE = 0.065 // fade-in/out width on each side of a card's segment

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function RoadmapSection() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const targetRef = useRef(0)
  const currentRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const cardsRef = useRef<(HTMLDivElement | null)[]>([])
  const progressRefs = useRef<(HTMLButtonElement | null)[]>([])
  const setProgressRef = useRef<((progress: number) => void) | null>(null)
  const activeStepRef = useRef(0)
  const isMobileRef = useRef(false)
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    activeStepRef.current = activeStep
  }, [activeStep])

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)")
    const update = () => {
      isMobileRef.current = media.matches
    }

    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  const scrollToStep = (stepIndex: number) => {
    const container = containerRef.current
    if (!container) return

    // Land in the middle of the stop's slice, where its card is fully shown.
    const targetProgress = (stepIndex + 0.5) / MILESTONES.length
    // Measured on screen, so it stays right when the page is zoomed.
    const rect = container.getBoundingClientRect()
    const scrubLength = rect.height - window.innerHeight
    const targetTop = window.scrollY + rect.top + scrubLength * targetProgress

    window.scrollTo({ top: targetTop, behavior: "smooth" })
  }

  const goToStep = (stepIndex: number) => {
    const nextStep = Math.max(0, Math.min(MILESTONES.length - 1, stepIndex))

    if (!isMobileRef.current) {
      // Desktop: scrolling drives the scrub, so just scroll there.
      scrollToStep(nextStep)
      return
    }

    setActiveStep(nextStep)
    const progress =
      MILESTONES.length <= 1 ? 0 : nextStep / (MILESTONES.length - 1)
    setProgressRef.current?.(progress)
  }

  const scrollToNextSection = () => {
    const nextSection = document.querySelector("#our-specialists")
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }

    const container = containerRef.current
    if (!container) return
    const targetTop =
      window.scrollY + container.getBoundingClientRect().bottom + 1
    window.scrollTo({ top: targetTop, behavior: "smooth" })
  }

  const scrollToNextStep = () => {
    const currentStep = activeStepRef.current

    if (currentStep >= MILESTONES.length - 1) {
      scrollToNextSection()
      return
    }

    goToStep(currentStep + 1)
  }

  const scrollToPreviousStep = () => {
    goToStep(activeStepRef.current - 1)
  }

  // Mobile: swipe left / right across the scene to change stop.
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    touchStartRef.current = { x: t.clientX, y: t.clientY }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start || !isMobileRef.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    goToStep(activeStepRef.current + (dx < 0 ? 1 : -1))
  }

  useEffect(() => {
    const containerEl = containerRef.current
    const canvas = canvasRef.current
    if (!containerEl || !canvas) return

    let disposed = false
    let inView = false
    let loading = false
    let lastProgress = -1
    let lastMobile: boolean | null = null
    const media = window.matchMedia("(max-width: 768px)")

    // Phones change stop with buttons, so they only ever show one frame per
    // stop; desktop scrubs through the whole sequence.
    const buildScrubber = () => {
      const mobile = media.matches
      const indices = mobile
        ? MILESTONES.map((_, i) =>
            Math.round((i / (MILESTONES.length - 1)) * (FRAME_COUNT - 1))
          )
        : Array.from({ length: FRAME_COUNT }, (_, i) => i)
      return createFrameScrubber({
        canvas,
        urls: indices.map((i) => FRAME_PATH(i + 1, "avif")),
        fallbackUrls: indices.map((i) => FRAME_PATH(i + 1, "webp")),
        sourceWidth: FRAME_WIDTH,
        maxCanvasWidth: 2560,
        sourceHeight: FRAME_HEIGHT,
        anchorEvery: mobile ? 1 : 8,
        windowRadius: mobile ? 0 : 8,
      })
    }
    let scrubber = buildScrubber()

    const computeProgress = () => {
      if (isMobileRef.current) {
        const maxProgress = MILESTONES.length - 1
        return maxProgress <= 0 ? 0 : activeStepRef.current / maxProgress
      }

      const rect = containerEl.getBoundingClientRect()
      const viewport = window.innerHeight
      // The scrub starts once the road reaches the top of the viewport, then
      // finishes as the sticky releases.
      const scrubLength = rect.height - viewport
      if (scrubLength <= 0) return 0
      return Math.max(0, Math.min(1, -rect.top / scrubLength))
    }

    const applyMilestones = (p: number) => {
      const mobile = isMobileRef.current
      if (p === lastProgress && mobile === lastMobile) return
      lastProgress = p
      lastMobile = mobile

      const n = MILESTONES.length
      const currentStep = stepFromProgress(p, mobile)
      MILESTONES.forEach((m, i) => {
        const start = i / n
        const end = (i + 1) / n
        // Each card is fully visible across its slice. The fade straddles the
        // boundary so the card and the rail change stop at the same moment.
        const half = CARD_FADE / 2
        const fadeIn =
          i === 0 ? 1 : smoothstep(start - half, start + half, p)
        const fadeOut =
          i === n - 1 ? 1 : 1 - smoothstep(end - half, end + half, p)
        const alpha = mobile
          ? i === currentStep
            ? 1
            : 0
          : Math.max(0, Math.min(1, fadeIn * fadeOut))
        const card = cardsRef.current[i]
        if (card) {
          card.style.opacity = String(alpha)
          card.style.transform = mobile
            ? "translateY(0)"
            : `translateY(${(1 - alpha) * 14}px)`
          card.style.pointerEvents = alpha > 0.5 ? "auto" : "none"
          // Hidden cards are skipped by the browser entirely.
          card.style.visibility = alpha > 0.001 ? "visible" : "hidden"
        }
        const progressItem = progressRefs.current[i]
        if (progressItem) {
          const stepFill = mobile
            ? i <= currentStep
              ? 1
              : 0
            : Math.max(0, Math.min(1, (p - start) / (end - start)))
          progressItem.style.setProperty("--pj-step-fill", String(stepFill))
          progressItem.classList.toggle("is-passed", i < currentStep)
          progressItem.classList.toggle("is-active", i === currentStep)
        }
      })
      if (currentStep !== activeStepRef.current) {
        activeStepRef.current = currentStep
        setActiveStep(currentStep)
      }
    }

    const render = (p: number) => {
      scrubber.setProgress(p)
      applyMilestones(p)
    }

    setProgressRef.current = (progress: number) => {
      targetRef.current = Math.max(0, Math.min(1, progress))
      currentRef.current = targetRef.current
      render(currentRef.current)
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }

    const tick = () => {
      rafRef.current = null
      if (disposed) return
      const delta = targetRef.current - currentRef.current
      if (Math.abs(delta) > SCRUB_SETTLE_EPSILON) {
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
      if (lastProgress < 0) {
        // First paint: no easing, just show the right state.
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
    const onMediaChange = () => {
      scrubber.destroy()
      scrubber = buildScrubber()
      if (loading) scrubber.start()
      scrubber.setActive(inView)
      lastProgress = -1
      wake()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") wake()
    }
    const onPageShow = () => {
      scrubber.resize()
      wake()
    }

    // Start downloading shortly before the section arrives...
    const nearObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loading = true
          scrubber.start()
          nearObserver.disconnect()
        }
      },
      { rootMargin: "1500px 0px" }
    )
    nearObserver.observe(containerEl)

    // ...and only animate while it is actually on screen.
    const viewObserver = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      scrubber.setActive(inView)
      wake()
    })
    viewObserver.observe(containerEl)

    wake()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    window.addEventListener("pageshow", onPageShow)
    document.addEventListener("visibilitychange", onVisibilityChange)
    media.addEventListener("change", onMediaChange)
    return () => {
      disposed = true
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      nearObserver.disconnect()
      viewObserver.disconnect()
      scrubber.destroy()
      setProgressRef.current = null
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("pageshow", onPageShow)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      media.removeEventListener("change", onMediaChange)
    }
  }, [])

  return (
    <>
      {/* ── ROAD SCRUB ── */}
      <div ref={containerRef} className="pj-road-scroll" id="road">
        <div
          className="pj-road-sticky"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pj-road-canvas"
          />

          {/* One card per stop; only the current one is visible */}
          {MILESTONES.map((m, i) => (
            <div
              key={m.title}
              ref={(el) => {
                cardsRef.current[i] = el
              }}
              className="pj-card"
              aria-hidden={activeStep !== i}
            >
              <p className="pj-card-eyebrow">Your care pathway</p>
              <h3 className="pj-card-title">{m.title}</h3>
              <p className="pj-card-desc">{m.desc}</p>
              {"cta" in m && m.cta ? (
                <Link
                  href={m.cta.href}
                  className="pj-card-cta"
                  tabIndex={activeStep === i ? 0 : -1}
                >
                  {m.cta.label}
                  <span className="pj-card-cta-arrow" aria-hidden>
                    →
                  </span>
                </Link>
              ) : null}
            </div>
          ))}

          {/* Pathway rail: shows every stop, doubles as navigation */}
          <nav className="pj-rail" aria-label="Care pathway steps">
            <ol className="pj-rail-steps">
              {MILESTONES.map((m, i) => (
                <li key={m.title}>
                  <button
                    type="button"
                    ref={(el) => {
                      progressRefs.current[i] = el
                    }}
                    className="pj-rail-step"
                    aria-current={activeStep === i ? "step" : undefined}
                    aria-label={`Step ${i + 1} of ${MILESTONES.length}: ${m.title}`}
                    onClick={() => goToStep(i)}
                  >
                    <span className="pj-rail-track" aria-hidden />
                    <span className="pj-rail-name" aria-hidden>
                      {m.title}
                    </span>
                  </button>
                </li>
              ))}
            </ol>

            <div className="pj-rail-nav">
              <span className="pj-rail-count" aria-hidden>
                Step {activeStep + 1}
                <i> of {MILESTONES.length}</i>
              </span>
              <button
                type="button"
                className="pj-rail-arrow"
                aria-label="Previous step"
                onClick={scrollToPreviousStep}
                disabled={activeStep === 0}
              >
                <span aria-hidden>←</span>
              </button>
              <button
                type="button"
                className="pj-rail-arrow"
                aria-label={
                  activeStep === MILESTONES.length - 1
                    ? "Continue to treatments"
                    : "Next step"
                }
                onClick={scrollToNextStep}
              >
                <span aria-hidden>
                  {activeStep === MILESTONES.length - 1 ? "↓" : "→"}
                </span>
              </button>
            </div>
          </nav>
        </div>
      </div>
    </>
  )
}
