import { useEffect, useRef, useState } from 'react'
import { profile, socials } from '../../data/portfolio'
import SocialIcon from '../../components/icons'
import scrollToHash from '../../lib/scrollToHash'
import './hero.css'
import './hero.global.css'

/* ---------------------------------------------------------------------------------------------------------------
   Hero v2: giant outlined name, a ray-marched iridescent orb (one fragment shader, no libraries) that follows the
   cursor, a live local clock, magnetic buttons and a tech marquee. Plain WebGL1; if it is unavailable the CSS orb
   in .orb-fb is shown instead.
   --------------------------------------------------------------------------------------------------------------- */

const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec2 uCenter;

mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }

float map(vec3 p){
  p.xz *= rot(uTime * 0.18 + uMouse.x * 0.9);
  p.yz *= rot(uMouse.y * 0.6 + 0.25);
  float d = length(p) - 1.0;
  float n = sin(p.x * 2.2 + uTime * 0.9) * sin(p.y * 2.0 + uTime * 0.7) * sin(p.z * 2.4 + uTime * 0.8);
  d += n * 0.24 + sin(p.y * 5.0 + uTime * 1.3) * 0.02;
  return d * 0.7;
}

vec3 normalAt(vec3 p){
  vec2 e = vec2(0.003, 0.0);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  uv -= uCenter + uMouse * 0.035;
  vec3 ro = vec3(0.0, 0.0, 6.9);
  vec3 rd = normalize(vec3(uv, -1.75));

  float t = 0.0, minD = 10.0, tc = 0.0; bool hit = false;
  for (int i = 0; i < 52; i++){
    float d = map(ro + rd * t);
    if (d < minD){ minD = d; tc = t; }
    if (d < 0.002){ hit = true; tc = t; break; }
    t += d;
    if (t > 12.0) break;
  }

  vec3 c1 = vec3(1.0, 0.36, 0.66);
  vec3 c2 = vec3(0.46, 0.36, 1.0);
  vec3 c3 = vec3(0.22, 0.86, 1.0);
  vec3 c4 = vec3(1.0, 0.82, 0.45);

  float g = exp(-minD * 3.4) * 0.5;
  vec3 gc = mix(c2, c1, 0.5 + 0.5 * sin(uTime * 0.5));
  float a = hit ? 1.0 : 1.0 - smoothstep(0.0, 0.04, minD);   /* soft silhouette instead of a hard, jagged edge */
  if (a <= 0.0){ gl_FragColor = vec4(gc * g, g); return; }

  vec3 p = ro + rd * tc;
  vec3 n = normalAt(p);
  vec3 L = normalize(vec3(-0.5, 0.8, 0.7));
  float diff = max(dot(n, L), 0.0);
  float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  float spec = pow(max(dot(reflect(rd, n), L), 0.0), 38.0);

  float k = n.y * 0.5 + 0.5 + fres * 0.55 + sin(uTime * 0.4 + n.x * 2.2) * 0.14;
  vec3 col = mix(c1, c2, smoothstep(0.0, 0.45, k));
  col = mix(col, c3, smoothstep(0.4, 0.85, k));
  col = mix(col, c4, smoothstep(0.85, 1.25, k));
  col = col * (0.34 + 0.8 * diff) + spec * 0.95 + fres * 0.4 * c3;

  gl_FragColor = vec4(col * a + gc * g * (1.0 - a), a + g * (1.0 - a));
}
`

const STACK = ['React', 'Vite', 'Tailwind CSS', 'Three.js', 'WebGL', 'Blender', 'Figma', 'Python', 'C']

function useClock() {
  const [t, setT] = useState('')
  useEffect(() => {
    const f = () => setT(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date()))
    f()
    const id = setInterval(f, 30000)
    return () => clearInterval(id)
  }, [])
  return t
}

export default function Hero() {
  const ref = useRef(null)
  const canvasRef = useRef(null)
  const clock = useClock()

  useEffect(() => {
    const sec = ref.current
    const root = document.documentElement
    const nav = document.querySelector('header.nav')

    /* this hero has no loader: let the page show and reveal the navbar straight away */
    root.classList.remove('loading')
    nav?.removeAttribute('data-enter')
    const readyRaf = requestAnimationFrame(() => sec.classList.add('ready'))

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const fine = matchMedia('(pointer: fine)').matches

    /* ---------- pointer state (smoothed) ---------- */
    let tx = 0, ty = 0, mx = 0, my = 0, raf = 0
    const onMove = (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = -((e.clientY / innerHeight) * 2 - 1) }
    if (fine && !calm) addEventListener('pointermove', onMove, { passive: true })

    /* ---------- WebGL orb ---------- */
    const canvas = canvasRef.current
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    let running = false, visible = true, start = performance.now(), stopGL = () => {}

    if (!gl) {
      sec.classList.add('nogl')
    } else {
      const compile = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null }
        return s
      }
      const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG)
      const prog = vs && fs ? gl.createProgram() : null
      if (prog) { gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog) }
      if (!prog || !gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        sec.classList.add('nogl')
      } else {
        gl.useProgram(prog)
        const buf = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        const loc = gl.getAttribLocation(prog, 'aPos')
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
        const U = (n) => gl.getUniformLocation(prog, n)
        const uRes = U('uRes'), uTime = U('uTime'), uMouse = U('uMouse'), uCenter = U('uCenter')

        const resize = () => {
          const r = canvas.getBoundingClientRect()
          const q = Math.min(devicePixelRatio || 1, 1.5)
          canvas.width = Math.max(2, Math.round(r.width * q)); canvas.height = Math.max(2, Math.round(r.height * q))
          gl.viewport(0, 0, canvas.width, canvas.height)
        }
        const draw = (time) => {
          mx += (tx - mx) * 0.06; my += (ty - my) * 0.06
          const narrow = innerWidth < 768
          gl.uniform2f(uRes, canvas.width, canvas.height)
          gl.uniform1f(uTime, calm ? 2.0 : time)
          gl.uniform2f(uMouse, mx, my)
          gl.uniform2f(uCenter, 0, narrow ? 0.13 : 0.02)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          sec.style.setProperty('--px', (mx * -14).toFixed(2) + 'px')
          sec.style.setProperty('--py', (my * 8).toFixed(2) + 'px')
        }
        const loop = () => {
          if (!running) return
          draw((performance.now() - start) / 1000)
          raf = requestAnimationFrame(loop)
        }
        const play = () => { if (!running && visible && !calm) { running = true; raf = requestAnimationFrame(loop) } }
        const pause = () => { running = false; cancelAnimationFrame(raf) }

        resize()
        draw(0)
        const ro = new ResizeObserver(() => { resize(); draw((performance.now() - start) / 1000) })
        ro.observe(canvas)
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : pause() })
        io.observe(sec)
        play()
        stopGL = () => { pause(); ro.disconnect(); io.disconnect() }
      }
    }

    /* ---------- magnetic buttons ---------- */
    const mags = [...sec.querySelectorAll('[data-mag]')]
    const offs = []
    if (fine && !calm) {
      mags.forEach((el) => {
        const move = (e) => {
          const r = el.getBoundingClientRect()
          const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
          el.style.transform = `translate(${(dx * 0.28).toFixed(1)}px,${(dy * 0.4).toFixed(1)}px)`
        }
        const out = () => { el.style.transform = '' }
        el.addEventListener('pointermove', move); el.addEventListener('pointerleave', out)
        offs.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out) })
      })
    }

    return () => {
      cancelAnimationFrame(readyRaf)
      removeEventListener('pointermove', onMove)
      stopGL()
      offs.forEach((f) => f())
    }
  }, [])

  const first = profile.name.split(' ')[0].toUpperCase()

  return (
    <div className="sec sec-clip sec-hero xh" id="hero" ref={ref}>
      <div className="bg" aria-hidden="true"><i className="g1" /><i className="g2" /><i className="g3" /><i className="grain" /></div>

      <div className="stage" id="top">
        <h1 className="big" aria-label={`${profile.name}, ${profile.role}`}>
          {[...first].map((c, i) => (
            <span className="l" key={i} aria-hidden="true" style={{ '--i': i }}>{c}</span>
          ))}
        </h1>

        <div className="orb-fb" aria-hidden="true" />
        <canvas className="orb" ref={canvasRef} aria-hidden="true" />

        <div className="corner tl rise" style={{ '--r': 1 }}>
          <span className="tag"><i className="dot" />Open to new projects</span>
          <span className="role">{profile.role}</span>
        </div>
        <div className="corner tr rise" style={{ '--r': 2 }}>
          <span>{profile.location}</span>
          <span className="clock">{clock} IST</span>
        </div>

        <div className="copy rise" style={{ '--r': 3 }}>
          <p className="lead">
            I build fast, interactive and accessible web experiences with <b>React</b>, <b>WebGL</b> and a lot of care for the details.
          </p>
          <div className="cta">
            <a className="xbtn solid" data-mag href="#work" onClick={(e) => scrollToHash(e, '#work')}>
              <span>View projects</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </a>
            <a className="xbtn ghost" data-mag href="#contact" onClick={(e) => scrollToHash(e, '#contact')}><span>Start a project</span></a>
          </div>
        </div>

        <ul className="hsoc rise" style={{ '--r': 4 }} aria-label="Social links">
          {socials.map((s) => (
            <li key={s.id}>
              <a href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} data-mag><SocialIcon id={s.id} /></a>
            </li>
          ))}
        </ul>
      </div>

      <div className="strip" aria-hidden="true">
        <div className="track">
          {[0, 1].map((k) => (
            <div className="set" key={k}>
              {STACK.map((s) => (<span key={s + k}>{s}<i /></span>))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
