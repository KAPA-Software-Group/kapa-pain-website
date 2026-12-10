"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

const PROCEDURE_GROUPS = [
  {
    label: "Assessment and planning",
    items: [
      {
        href: "/patient-procedures/chronic-pain-assessment-medical-management",
        label: "Chronic pain assessment",
      },
    ],
  },
  {
    label: "Nerve and spine",
    items: [
      { href: "/patient-procedures/nerve-hydrodissection", label: "Nerve hydrodissection" },
      { href: "/patient-procedures/nerve-blocks-diagnostic-injections", label: "Nerve blocks and diagnostic injections" },
      { href: "/patient-procedures/radiofrequency-ablation", label: "Radiofrequency ablation" },
      { href: "/patient-procedures/epidural-injections", label: "Epidural injections" },
    ],
  },
  {
    label: "Joint and specialized",
    items: [
      { href: "/patient-procedures/arthritis-joint-injections", label: "Arthritis joint injections" },
      { href: "/patient-procedures/stellate-ganglion-block", label: "Stellate ganglion block" },
      { href: "/patient-procedures/advanced-specialized-procedures", label: "Advanced and specialized procedures" },
    ],
  },
]

const SERVICE_GROUPS = [
  {
    label: "Services",
    items: [
      { href: "/services/image-guided-procedures", label: "Image-guided procedures" },
      { href: "/services/regenerative-sports-therapy", label: "Regenerative and sports therapy" },
      { href: "/services/medication-management", label: "Medication management" },
      { href: "/services/fluoroscopy", label: "Fluoroscopy" },
    ],
  },
]

type NavItem = {
  href: string
  label: string
  groups?: typeof PROCEDURE_GROUPS
}

const NAV_ITEMS: NavItem[] = [
  { href: "/patient-procedures", label: "Procedures", groups: PROCEDURE_GROUPS },
  { href: "/services", label: "Services", groups: SERVICE_GROUPS },
  { href: "/doctors", label: "Specialists" },
  { href: "/locations", label: "Locations" },
  { href: "/faq", label: "FAQ" },
]

// Dark image scenes the bar stays see-through over: the homepage sunset and
// road, and the large photo header at the top of every inner page.
const DARK_SECTIONS = ".sh-root, .pj-road-scroll, .inner-hero"

const CONTACT = { href: "/contact-us", label: "Contact us" }
const REFERRAL = { href: "/referrals", label: "Referral form" }

function Chevron() {
  return (
    <svg
      className="nav-chevron"
      width="10"
      height="6"
      viewBox="0 0 10 6"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M1 1l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

type SiteHeaderProps = {
  overlay?: boolean
}

export function SiteHeader({ overlay = false }: SiteHeaderProps) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(!overlay)
  const [inScrub, setInScrub] = useState(false)
  const [onLight, setOnLight] = useState(false)
  const isActivePath = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)
  const closeMenu = () => setMenuOpen(false)

  const handleLogoClick = () => {
    setMenuOpen(false)
    if (pathname !== "/") {
      window.sessionStorage.setItem("precision-home-logo-reset", "1")
      window.location.assign("/")
    }
  }

  useEffect(() => {
    if (pathname !== "/") return

    const shouldScrollTop =
      window.sessionStorage.getItem("precision-home-logo-reset") === "1"
    window.sessionStorage.removeItem("precision-home-logo-reset")

    const resetHomeScrollState = () => {
      document.documentElement.style.removeProperty("overflow")
      document.documentElement.style.removeProperty("position")
      document.body.style.removeProperty("overflow")
      document.body.style.removeProperty("position")
      document.body.style.removeProperty("top")

      if (shouldScrollTop) {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" })
      }
    }

    resetHomeScrollState()
    const raf = window.requestAnimationFrame(resetHomeScrollState)
    const timers = [80, 250, 600].map((delay) =>
      window.setTimeout(resetHomeScrollState, delay)
    )

    return () => {
      window.cancelAnimationFrame(raf)
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [pathname])

  // One scroll listener, run at most once per frame.
  useEffect(() => {
    let frame = 0
    let hero: HTMLElement | null = null
    let road: HTMLElement | null = null
    const find = (current: HTMLElement | null, selector: string) =>
      current?.isConnected
        ? current
        : (document.querySelector(selector) as HTMLElement | null)
    const isVisible = (el: HTMLElement | null) => {
      if (!el) return false
      const rect = el.getBoundingClientRect()
      return rect.top < window.innerHeight && rect.bottom > 0
    }

    const update = () => {
      frame = 0
      hero = find(hero, ".sh-root")
      road = find(road, ".pj-road-scroll")
      if (overlay) {
        // Measured on screen, so it stays right when the page is zoomed.
        const scrubBottom = hero
          ? hero.getBoundingClientRect().bottom + window.scrollY - window.innerHeight
          : 60
        setScrolled(window.scrollY > scrubBottom)
      }
      setInScrub(isVisible(hero) || isVisible(road))

      // The bar turns solid black whenever it sits over a light section:
      // look at what is actually showing just below its bottom edge (inner
      // pages slide their content up over a pinned photo header).
      const nav = document.querySelector(".nav") as HTMLElement | null
      if (nav) {
        const edge = nav.getBoundingClientRect().bottom + 2
        const under = document
          .elementsFromPoint(window.innerWidth / 2, edge)
          .find((el) => !nav.contains(el))
        setOnLight(!under?.closest(DARK_SECTIONS))
      }
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [overlay])

  // Phone menu: Escape closes it, and the page behind does not scroll.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [menuOpen])

  const navClassName = [
    "nav",
    scrolled ? "scrolled" : "",
    inScrub ? "scrub-active" : "",
    onLight ? "on-light" : "",
    menuOpen ? "menu-open" : "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <nav className={navClassName} aria-label="Main">
      <Link
        href="/"
        className="nav-logo"
        scroll
        onClick={(event) => {
          if (pathname !== "/") event.preventDefault()
          handleLogoClick()
        }}
      >
        <Image
          src="/media/logo/Logo-header.webp"
          alt="Precision Care Centre"
          width={96}
          height={64}
          sizes="64px"
          priority
          className="nav-logo-img"
        />
        <span className="nav-logo-name">Precision Care Centre</span>
      </Link>

      <ul className="nav-links">
        {NAV_ITEMS.map((item) => (
          <li
            key={item.href}
            className={item.groups ? "nav-item has-menu" : "nav-item"}
          >
            <Link
              href={item.href}
              className={isActivePath(item.href) ? "nav-link is-active" : "nav-link"}
              aria-current={isActivePath(item.href) ? "page" : undefined}
            >
              {item.label}
              {item.groups ? <Chevron /> : null}
            </Link>

            {item.groups ? (
              <div className="nav-menu">
                <div
                  className={[
                    "nav-menu-panel",
                    item.groups.length > 1 ? "is-wide" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {item.groups.map((group) => (
                    <div key={group.label} className="nav-menu-group">
                      <p className="nav-menu-label">{group.label}</p>
                      <ul>
                        {group.items.map((sub) => (
                          <li key={sub.href}>
                            <Link
                              href={sub.href}
                              className={
                                pathname === sub.href
                                  ? "nav-menu-link is-active"
                                  : "nav-menu-link"
                              }
                            >
                              {sub.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <Link href={item.href} className="nav-menu-all">
                    View all {item.label.toLowerCase()} →
                  </Link>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="nav-actions">
        <Link href={CONTACT.href} className="nav-btn nav-btn-ghost">
          {CONTACT.label}
        </Link>
        <Link href={REFERRAL.href} className="nav-btn nav-btn-solid">
          {REFERRAL.label}
        </Link>
      </div>

      <button
        type="button"
        className="nav-menu-toggle"
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls="site-mobile-nav"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="nav-menu-toggle-icon" aria-hidden="true">
          <span />
          <span />
        </span>
        <span className="nav-menu-toggle-label">{menuOpen ? "Close" : "Menu"}</span>
      </button>

      <div
        id="site-mobile-nav"
        className={menuOpen ? "mobile-nav is-open" : "mobile-nav"}
        hidden={!menuOpen}
      >
        <ul className="mobile-nav-links">
          {NAV_ITEMS.map((item) =>
            item.groups ? (
              <li key={item.href}>
                {/* Same name on every group: opening one closes the others,
                    so the list never grows too long. */}
                <details
                  className="mobile-nav-group"
                  name="mobile-nav-group"
                  open={isActivePath(item.href)}
                >
                  <summary
                    className={
                      isActivePath(item.href)
                        ? "mobile-nav-link is-active"
                        : "mobile-nav-link"
                    }
                  >
                    <span>{item.label}</span>
                    <span className="mobile-nav-plus" aria-hidden="true" />
                  </summary>
                  <div className="mobile-nav-sub">
                    {item.groups.map((group) => (
                      <div key={group.label} className="mobile-nav-subgroup">
                        {item.groups && item.groups.length > 1 ? (
                          <p className="mobile-nav-sublabel">{group.label}</p>
                        ) : null}
                        {group.items.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className={
                              pathname === sub.href
                                ? "mobile-nav-sublink is-active"
                                : "mobile-nav-sublink"
                            }
                            aria-current={pathname === sub.href ? "page" : undefined}
                            onClick={closeMenu}
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    ))}
                    <Link
                      href={item.href}
                      className="mobile-nav-sublink mobile-nav-all"
                      onClick={closeMenu}
                    >
                      View all {item.label.toLowerCase()}
                      <span className="mobile-nav-arrow" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </div>
                </details>
              </li>
            ) : (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={
                    isActivePath(item.href)
                      ? "mobile-nav-link is-active"
                      : "mobile-nav-link"
                  }
                  aria-current={isActivePath(item.href) ? "page" : undefined}
                  onClick={closeMenu}
                >
                  <span>{item.label}</span>
                  <span className="mobile-nav-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            )
          )}
        </ul>

        {/* Pinned to the bottom of the menu so it is always in reach. */}
        <div className="mobile-nav-actions">
          <Link
            href={REFERRAL.href}
            className="nav-btn mobile-nav-btn-solid"
            onClick={closeMenu}
          >
            {REFERRAL.label}
          </Link>
          <Link
            href={CONTACT.href}
            className="nav-btn mobile-nav-btn-outline"
            onClick={closeMenu}
          >
            {CONTACT.label}
          </Link>
        </div>
      </div>
    </nav>
  )
}
