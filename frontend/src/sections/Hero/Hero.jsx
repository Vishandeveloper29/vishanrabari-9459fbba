import { useEffect, useRef } from 'react'
import { profile, socials } from '../../data/portfolio'
import SocialIcon from '../../components/icons'
import scrollToHash from '../../lib/scrollToHash'
import initHero from './heroEngine'
import './hero.css'
import './hero.global.css'

/* One word of the headline: every character sits in its own mask (.cm) so it can rise in and widen near the cursor. */
function Word({ text, em }) {
  return (
    <span className={'w' + (em ? ' em' : '')}>
      {[...text].map((c, i) => (
        <span className="cm" key={i}><span className="ch">{c}</span></span>
      ))}
    </span>
  )
}

const CHIPS = [
  { t: 'React',    x: '-6%', y: '4%',  z: 28, c: '#61dafb', d: '0s' },
  { t: 'Three.js', x: '70%', y: '-2%', z: 46, c: '#a78bfa', d: '-1.2s' },
  { t: 'WebGL',    x: '66%', y: '44%', z: 20, c: '#f472b6', d: '-2.4s' },
  { t: 'GSAP',     x: '-10%', y: '58%', z: 38, c: '#34d399', d: '-3.1s' },
  { t: 'Tailwind', x: '70%', y: '90%', z: 52, c: '#38bdf8', d: '-0.6s' },
]

const PILL_FALLBACK = 'https://picsum.photos/seed/folio-desk/760/280'

export default function Hero() {
  const ref = useRef(null)

  useEffect(() => {
    const nav = document.querySelector('header.nav')
    const stop = initHero(ref.current, nav)

    /* parallax for the floating chips: each one moves by its own depth (data-z) */
    const root = ref.current
    const chips = [...root.querySelectorAll('.orbit .chip')]
    const fine = window.matchMedia('(pointer: fine)').matches
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, mx = innerWidth / 2, my = innerHeight * 0.38, px = mx, py = my
    const onMove = (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; px = e.clientX; py = e.clientY }
    const tick = () => {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08
      mx += (px - mx) * 0.1; my += (py - my) * 0.1
      root.style.setProperty('--mx', mx.toFixed(1) + 'px'); root.style.setProperty('--my', my.toFixed(1) + 'px')
      chips.forEach((el) => {
        const z = +el.dataset.z || 0
        el.style.transform = `translate3d(${(-cx * z).toFixed(2)}px,${(-cy * z).toFixed(2)}px,0)`
      })
      raf = requestAnimationFrame(tick)
    }
    if (fine && !calm) { addEventListener('pointermove', onMove, { passive: true }); tick() }

    return () => {
      removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
      if (typeof stop === 'function') stop()
    }
  }, [])

  return (
    <div className="sec sec-clip sec-hero" id="hero" ref={ref}>
      <canvas id="ink" aria-hidden="true" />

      <div className="loader" id="loader" aria-hidden="true">
        <div className="ld-cap"><span>UI</span><span>API</span><span>DATA</span></div>
      </div>
      <div className="ld-num" id="ldNum" aria-hidden="true">00</div>

      <div id="top">
        <section className="hero" aria-labelledby="h">
          <h1 id="h" data-enter aria-label="Calm, fast web products for teams that ship.">
            <span className="ln" aria-hidden="true"><Word text="Calm," />{' '}<Word text="fast" /></span>{' '}
            <span className="ln" aria-hidden="true"><Word text="web" />{' '}<Word text="products" /></span>{' '}
            <span className="ln" aria-hidden="true">
              <i className="pill">
                <img
                  src={profile.heroPill}
                  alt=""
                  loading="eager"
                  onError={(e) => { if (e.currentTarget.src !== PILL_FALLBACK) e.currentTarget.src = PILL_FALLBACK }}
                />
              </i>{' '}
              <Word text="for" />{' '}<Word text="teams" />
            </span>{' '}
            <span className="ln" aria-hidden="true"><Word text="that" />{' '}<Word text="ship." em /></span>
          </h1>

          <div className="art" id="art" aria-hidden="true" />

          {/* floating glass chips around the laptop; they drift with the mouse (parallax, see useEffect) */}
          <div className="orbit" aria-hidden="true">
            {CHIPS.map((c) => (
              <span className="chip" key={c.t} data-z={c.z} style={{ left: c.x, top: c.y }}>
                <b style={{ animationDelay: c.d }}><i style={{ background: c.c }} />{c.t}</b>
              </span>
            ))}
          </div>

          <div className="foot" data-enter>
            <div className="foot-l">
              <p className="roles" aria-label="Frontend developer, 3D web, interactive UI, accessible UI">
                <span>I build</span>
                <span className="rot" aria-hidden="true">
                  <span className="rin">
                    <span>React interfaces</span><span>3D on the web</span><span>Interactive UI</span><span>Accessible UI</span><span>React interfaces</span>
                  </span>
                </span>
              </p>
              <p className="status"><i aria-hidden="true" />Open to new projects</p>
              <p className="lead">
                Full-stack developer. I design, build and ship fast, accessible products, from the first sketch to the production deploy.
              </p>
              <div className="cta">
                <a className="btn" href="#work" onClick={(e) => scrollToHash(e, '#work')}>
                  View projects
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 13 13 3M5 3h8v8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
                  </svg>
                </a>
                <a className="link" href="#contact" onClick={(e) => scrollToHash(e, '#contact')}>Start a project</a>
              </div>
            </div>
            <div className="social">
              <p className="social-l">Find me on</p>
              <ul className="icons">
                {socials.map((s) => (
                  <li key={s.id}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                      <SocialIcon id={s.id} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* a laptop that shows the three layers of a product: UI, API, DATA */}
      <canvas id="obj" aria-hidden="true" />
    </div>
  )
}
