import Link from "next/link"
import { RoadmapSection } from "@/components/roadmap-section"
import { ScrollHero } from "@/components/scroll-hero"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { RevealObserver } from "@/components/reveal-observer"

const SPECIALTIES = [
  {
    title: "Interventional radiology",
    href: "/doctors#interventional-radiology",
    desc: "Image-guided procedures use fluoroscopy and ultrasound to target painful joints, nerves, tendons, and soft tissues with precision.",
  },
  {
    title: "Anesthesiology and chronic pain",
    href: "/doctors#anesthesiology-pain-medicine",
    desc: "Chronic pain expertise helps connect symptoms, medication strategy, and procedural options into a clear treatment plan.",
  },
  {
    title: "Chronic pain specialists",
    href: "/doctors#nurse-practitioner-pain-consulting",
    desc: "Focused pain consultations support assessment, education, follow-up, and coordination throughout each patient's care pathway.",
  },
]

const SERVICES: { name: string; desc: string; href?: string }[] = [
  {
    name: "Image-guided procedures",
    href: "/services/image-guided-procedures",
    desc: "Fluoroscopic and ultrasound-guided injections deliver treatment precisely to the source, with real-time imaging accuracy.",
  },
  {
    name: "Regenerative and sports therapy",
    href: "/services/regenerative-sports-therapy",
    desc: "PRP, prolotherapy, and sport-specific rehabilitation that activate the body's natural healing potential for lasting recovery.",
  },
  {
    name: "Medication management",
    href: "/services#medication-management",
    desc: "Pharmacological strategies that balance effective pain control with long-term safety, quality of life, and patient wellbeing.",
  },
  {
    name: "Migraine and headache care",
    desc: "Neurologist-led diagnosis and ongoing management of chronic migraines, cluster headaches, and tension-type disorders.",
  },
  {
    name: "Trigger point injections and nerve blocks",
    href: "/patient-procedures/nerve-blocks-diagnostic-injections",
    desc: "Targeted treatments that relax painful muscle knots and interrupt pain signals from irritated nerves, providing meaningful relief, improved mobility, and direction for the next step in care.",
  },
  {
    name: "Lidocaine and ketamine infusions",
    desc: "Controlled IV treatments that calm overactive pain signals in the nervous system. They are considered for complex, persistent, or nerve-related pain when other treatments have not provided enough relief.",
  },
]

const CONDITIONS = [
  "Chronic back pain",
  "Neck pain",
  "Osteoarthritis",
  "Sciatica",
  "Sports injuries",
  "Disc herniation",
  "Facet joint pain",
  "Sacroiliac pain",
  "Fibromyalgia",
  "Neuropathic pain",
  "Migraines",
  "Cluster headaches",
  "Shoulder pain",
  "Knee pain",
  "Complex regional pain",
  "Post-surgical pain",
]

const LOCATIONS = [
  {
    city: "Brampton",
    tag: "Main clinic",
    href: "/locations#brampton",
    address: ["Unit 200", "18 Kensington Road", "Brampton, ON L6T 4S5"],
    phone: "289-752-9388",
    email: "brampton@precisioncare.ca",
  },
  {
    city: "Hamilton",
    tag: "Second location",
    href: "/locations#hamilton",
    address: ["Unit 101", "25 Charlton Avenue East", "Hamilton, ON L8N 1Y2"],
    phone: "289-674-8220",
    email: "hamilton@precisioncare.ca",
  },
  {
    city: "Guelph",
    tag: "Third location",
    href: "/locations#guelph",
    address: ["Suite 202", "21 Surrey Street West", "Guelph, ON N1H 3R3"],
    phone: "519-265-9622",
    email: "guelph@precisioncare.ca",
  },
]

const HOURS = [
  { day: "Mon to Fri", time: "9:00 am to 5:00 pm" },
  { day: "Saturday", time: "By appointment" },
  { day: "Sunday", time: "Closed" },
]

const FAX = "289-800-9399"

function Arrow() {
  return (
    <svg
      className="hm-arrow"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8h10M9 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Check() {
  return (
    <svg
      className="hm-check"
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 9.5l3.2 3L14 5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Home() {
  return (
    <>
      <RevealObserver />
      <SiteHeader overlay />
      <ScrollHero />

      <div className="sh-reveal-wrap">
        <RoadmapSection />

        <div className="hm">
          {/* ── Specialists ── */}
          <section className="hm-section" id="our-specialists">
            <div className="hm-inner hm-split">
              <header className="hm-head reveal">
                <p className="hm-eyebrow">Our specialists</p>
                <h2 className="hm-h2">Led by interventional radiologists</h2>
                <p className="hm-lede">
                  Every image-guided procedure is planned and performed by a
                  specialist trained to use live imaging, so treatment is
                  directed at the source instead of guessed by feel.
                </p>
              </header>

              <ul className="hm-rows">
                {SPECIALTIES.map((item) => (
                  <li key={item.title} className="reveal">
                    <Link href={item.href} className="hm-row">
                      <span className="hm-row-text">
                        <span className="hm-h3">{item.title}</span>
                        <span className="hm-body">{item.desc}</span>
                      </span>
                      <Arrow />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── Treatments ── */}
          <section className="hm-section hm-tint" id="specialties">
            <div className="hm-inner">
              <header className="hm-head hm-head-row reveal">
                <div>
                  <p className="hm-eyebrow">Treatments and services</p>
                  <h2 className="hm-h2">Every dimension of pain, addressed</h2>
                </div>
                <Link href="/services" className="hm-btn hm-btn-outline">
                  View all services
                </Link>
              </header>

              <ul className="hm-cards">
                {SERVICES.map((s) => (
                  <li key={s.name} className="reveal">
                    {s.href ? (
                      <Link href={s.href} className="hm-card is-link">
                        <h3 className="hm-h3">{s.name}</h3>
                        <p className="hm-body">{s.desc}</p>
                        <span className="hm-card-more">
                          Learn more <Arrow />
                        </span>
                      </Link>
                    ) : (
                      <div className="hm-card">
                        <h3 className="hm-h3">{s.name}</h3>
                        <p className="hm-body">{s.desc}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── Conditions ── */}
          <section className="hm-section" id="conditions">
            <div className="hm-inner hm-split">
              <header className="hm-head reveal">
                <p className="hm-eyebrow">Conditions we treat</p>
                <h2 className="hm-h2">If it hurts, we treat it</h2>
              </header>

              <ul className="hm-conditions reveal">
                {CONDITIONS.map((c) => (
                  <li key={c}>
                    <Check />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── Locations ── */}
          <section className="hm-section hm-tint" id="locations">
            <div className="hm-inner">
              <header className="hm-head hm-head-row reveal">
                <div>
                  <p className="hm-eyebrow">Find us</p>
                  <h2 className="hm-h2">Three clinics, one standard of care</h2>
                </div>
                <Link href="/locations" className="hm-btn hm-btn-outline">
                  All locations
                </Link>
              </header>

              <ul className="hm-locations">
                {LOCATIONS.map((loc) => (
                  <li key={loc.city} className="hm-location reveal">
                    <p className="hm-location-tag">{loc.tag}</p>
                    <h3 className="hm-location-city">{loc.city}</h3>
                    <address className="hm-body">
                      {loc.address.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </address>

                    <dl className="hm-contact">
                      <div>
                        <dt>Phone</dt>
                        <dd>
                          <a href={`tel:${loc.phone.replace(/-/g, "")}`}>
                            {loc.phone}
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt>Email</dt>
                        <dd>
                          <a href={`mailto:${loc.email}`}>{loc.email}</a>
                        </dd>
                      </div>
                      <div>
                        <dt>Fax</dt>
                        <dd>{FAX}</dd>
                      </div>
                    </dl>

                    <dl className="hm-hours">
                      {HOURS.map((h) => (
                        <div key={h.day}>
                          <dt>{h.day}</dt>
                          <dd>{h.time}</dd>
                        </div>
                      ))}
                    </dl>

                    <Link href={loc.href} className="hm-link">
                      View {loc.city} clinic <Arrow />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── Call to action ── */}
          <section className="hm-section hm-dark">
            <div className="hm-inner hm-cta reveal">
              <p className="hm-eyebrow">Begin your care</p>
              <h2 className="hm-h2">
                Take the first step toward a life with less pain
              </h2>
              <p className="hm-lede">
                A referral from your family physician is all you need to begin.
                We&apos;ll take care of the rest.
              </p>
              <div className="hm-actions">
                <Link href="/referrals" className="hm-btn hm-btn-light">
                  Referral form
                </Link>
                <Link href="/contact-us" className="hm-btn hm-btn-ghost-light">
                  Contact the clinic
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <SiteFooter />
    </>
  )
}
