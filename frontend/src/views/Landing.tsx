import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { CARD_HTML, GROUPS, GROUP_COLORS, SELECTED, SENTENCES } from './landing/data'
import '../styles/landing.css'

const FLIP_WORDS = ['보도자료', '공지문', '안내문', '공고문', '뉴스']
const LAYER_CAPTIONS = [
  ['모든 카드는 원문 문장에서 시작해요', '문장마다 번호를 붙여 두기 때문에, 카드를 고쳐도 어느 문장에서 왔는지 남아요.'],
  ['담을 이야기는 직접 골라요', '글을 이야기 단위로 나눠 두면, 고른 이야기의 문장만 카드에 들어가요.'],
  ['완성된 카드에서 다시 원문으로', '카드 문구를 원문과 맞춰 보고, 다른 곳이 있으면 고친 뒤 다시 확인해요.'],
]
// 비교 수치는 측정 전 임시 값이다(화면에도 표시)
const BENCH = [
  { n: 'CardSync', deliver: 90, distort: 5, us: true },
  { n: '망고보드', deliver: 60, distort: 20 },
  { n: '타서비스1', deliver: 70, distort: 15 },
  { n: '타서비스2', deliver: 50, distort: 25 },
]
const METRICS = [
  { key: 'deliver', label: '원문 내용 전달률', hint: '높을수록 좋아요' },
  { key: 'distort', label: '왜곡률', hint: '낮을수록 좋아요' },
] as const
const ROW_H = 54

const v = (o: Record<string, string | number>) => o as CSSProperties
const groupOf: Record<string, number> = {}
GROUPS.forEach((g, i) => g.sids.forEach((s) => (groupOf[s] = i)))

function Card({ id, scale, p }: { id: string; scale: number; p?: string }) {
  return <div className="frame" data-p={p} style={v({ width: 300 * scale + 'px', height: 375 * scale + 'px', '--s': scale })} dangerouslySetInnerHTML={{ __html: CARD_HTML[id] }} />
}

const Icon = ({ id }: { id: string }) => (
  <svg className="ico">
    <use href={`#li-${id}`} />
  </svg>
)

function GoogleButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="gsi-btn" onClick={onClick} aria-label="Sign in with Google">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>Sign in with Google</span>
    </button>
  )
}

const TICK = <path d="M5 12.5l4.5 4.5L19 7.5" />

export default function Landing({ onStart }: { onStart: () => void }) {
  const root = useRef<HTMLElement>(null)
  const [flip, setFlip] = useState({ k: 0, out: false, moved: false })

  useEffect(() => {
    let t: number
    const id = window.setInterval(() => {
      setFlip((f) => ({ ...f, out: true }))
      t = window.setTimeout(() => setFlip((f) => ({ k: (f.k + 1) % FLIP_WORDS.length, out: false, moved: true })), 280)
    }, 2600)
    return () => {
      clearInterval(id)
      clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const $ = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s)!
    const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = el) => [...r.querySelectorAll<T>(s)]
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timers: number[] = []
    const observers: IntersectionObserver[] = []
    const once = (target: Element, fn: () => void, threshold = 0.45) => {
      const o = new IntersectionObserver(
        (es) => {
          if (es[0].isIntersecting) {
            o.disconnect()
            fn()
          }
        },
        { threshold },
      )
      o.observe(target)
      observers.push(o)
    }

    // 스크롤 등장
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in')
            io.unobserve(e.target)
          }
        }),
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    )
    $$('.rv').forEach((x) => io.observe(x))
    observers.push(io)
    once($('#probs .pgrid'), () => $$('.pr').forEach((p) => timers.push(window.setTimeout(() => p.classList.add('on'), reduce ? 0 : 400 + +p.dataset.k! * 700))), 0.3)
    once($('#trust'), () => $('#trust').classList.add('in'), 0.3)

    // 원문 → 정보 묶음 → 카드뉴스
    const stage = $('#lstage'),
      layers = $$('.layer', stage),
      btns = $$('#lctl button'),
      cap = $('#lcap')
    const set = (k: number) => {
      const first = stage.classList.contains('stacked')
      stage.classList.remove('stacked')
      layers.forEach((l, i) => {
        const d = i - k
        l.style.setProperty('--dl', first ? `${(2 - i) * 220}ms` : '0ms')
        l.style.transform = `translateX(calc(var(--gap) * ${d})) translateY(${Math.abs(d) * 24}px) rotateX(0deg) rotateZ(${d * 6}deg) scale(${d ? 0.86 : 1})`
        l.style.zIndex = String(10 - Math.abs(d))
        l.style.opacity = d ? '0.72' : '1'
        l.classList.toggle('on', !d)
      })
      btns.forEach((b, i) => {
        b.classList.toggle('on', i === k)
        b.setAttribute('aria-pressed', String(i === k))
      })
      $('#lcap b').textContent = LAYER_CAPTIONS[k][0]
      $('#lcap p').textContent = LAYER_CAPTIONS[k][1]
      cap.classList.remove('swap')
      void cap.offsetWidth
      cap.classList.add('swap')
    }
    btns.forEach((b, i) => (b.onclick = () => set(i)))
    layers.forEach((l, i) => (l.onclick = () => set(i)))
    once(stage, () => timers.push(window.setTimeout(() => stage.classList.contains('stacked') && set(0), reduce ? 0 : 700)))

    // 비교 막대
    let bench: number[] = []
    const play = () => {
      bench.forEach(clearTimeout)
      bench = []
      $$('.metric').forEach((m) => {
        const key = m.dataset.metric as 'deliver' | 'distort'
        const max = Math.max(...BENCH.map((s) => s[key]))
        const rows = $$('.row', m)
        rows.forEach((r) => {
          const f = r.querySelector<HTMLElement>('.fill')!
          f.style.transition = 'none'
          f.style.width = '0'
          void f.offsetWidth
          f.style.transition = ''
          r.querySelector('.val')!.textContent = '0%'
          r.classList.remove('done')
        })
        rows.forEach((r, k) =>
          bench.push(
            window.setTimeout(
              () => {
                const val = BENCH[+r.dataset.i!][key]
                r.querySelector<HTMLElement>('.fill')!.style.width = (val / max) * 100 + '%'
                const out = r.querySelector('.val')!,
                  t0 = performance.now()
                const tick = (t: number) => {
                  const p = Math.min(1, (t - t0) / 1100)
                  out.textContent = Math.round(val * (1 - Math.pow(1 - p, 3))) + '%'
                  if (p < 1) requestAnimationFrame(tick)
                }
                requestAnimationFrame(tick)
              },
              200 + k * 110,
            ),
          ),
        )
        bench.push(window.setTimeout(() => $$('.row.us', m).forEach((r) => r.classList.add('done')), 1400))
      })
    }
    const bo = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && play()), { threshold: 0.4 })
    bo.observe($('#bench'))
    observers.push(bo)

    // 유리 굴절은 크롬 계열만 (Safari·Firefox는 backdrop-filter의 SVG 필터를 지원하지 않아 흰 유리로 둔다)
    const ua = navigator.userAgent
    if (/Chrome|Chromium|Edg\//.test(ua) && !/Firefox/.test(ua))
      document.fonts.ready.then(() => {
        const c = $('.chip-glass'),
          w = c.offsetWidth,
          h = c.offsetHeight,
          r = h / 2,
          band = r * 0.85
        if (!w || !h) return
        const cv = document.createElement('canvas')
        cv.width = w
        cv.height = h
        const g = cv.getContext('2d')!,
          im = g.createImageData(w, h)
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const cx = Math.min(Math.max(x + 0.5, r), w - r),
              vx = x + 0.5 - cx,
              vy = y + 0.5 - r,
              d = Math.hypot(vx, vy) || 1,
              e = Math.max(0, r - d)
            const s = Math.max(0, 1 - e / band),
              m = s * s * (3 - 2 * s) * s
            const i = (y * w + x) * 4
            im.data[i] = 128 + (-vx / d) * m * 127
            im.data[i + 1] = 128 + (-vy / d) * m * 127
            im.data[i + 2] = 128
            im.data[i + 3] = 255
          }
        g.putImageData(im, 0, 0)
        const f = $<SVGFilterElement>('#lg'),
          mp = $<SVGFEImageElement>('#lgMap')
        for (const n of [f, mp]) {
          n.setAttribute('width', String(w))
          n.setAttribute('height', String(h))
        }
        mp.setAttribute('href', cv.toDataURL())
        document.documentElement.classList.add('lg')
      })

    return () => {
      timers.forEach(clearTimeout)
      bench.forEach(clearTimeout)
      observers.forEach((o) => o.disconnect())
      document.documentElement.classList.remove('lg')
    }
  }, [])

  return (
    <section id="landing" ref={root}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="lg" filterUnits="userSpaceOnUse" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
          <feImage id="lgMap" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="36" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <symbol id="li-check" viewBox="0 0 24 24">
          <path fill="currentColor" stroke="none" d="M22.32 4.04 8.48 17.88Q8.24 18.2 7.8 18.2Q7.36 18.2 7.12 17.88L1.76 12.52Q1.44 12.28 1.04 12.28Q0.64 12.28 0.32 12.52Q0 12.84 0 13.24Q0 13.64 0.32 13.96L5.68 19.32Q6.56 20.2 7.8 20.2Q9.04 20.2 9.92 19.32L23.76 5.48Q24 5.16 24 4.76Q24 4.36 23.76 4.04Q23.44 3.8 23.04 3.8Q22.64 3.8 22.32 4.04Z" />
        </symbol>
        <symbol id="li-right" viewBox="0 0 24 24">
          <path fill="currentColor" stroke="none" d="M19 12Q19 11.2 18.44 10.56L14.12 6.32Q13.8 6 13.4 6Q13 6 12.72 6.28Q12.44 6.56 12.44 7Q12.44 7.44 12.68 7.76L16.04 10.96H6.04Q5.56 10.96 5.28 11.28Q5 11.6 5 12Q5 12.4 5.28 12.72Q5.56 13.04 6.04 13.04H16.04L12.68 16.32Q12.44 16.56 12.44 17Q12.44 17.44 12.72 17.72Q13 18 13.4 18Q13.8 18 14.12 17.68L18.44 13.44Q19 12.8 19 12Z" />
        </symbol>
        <symbol id="li-alert" viewBox="0 0 24 24">
          <path fill="currentColor" stroke="none" d="M12 0Q8.72 0 5.96 1.6Q3.2 3.2 1.6 5.96Q0 8.72 0 12Q0 15.28 1.6 18.04Q3.2 20.8 5.96 22.4Q8.72 24 12 24Q15.28 24 18.04 22.4Q20.8 20.8 22.4 18.04Q24 15.28 24 12Q24 8.72 22.4 5.96Q20.8 3.2 18.04 1.6Q15.28 0 12 0ZM12 22Q9.28 22 7 20.64Q4.72 19.28 3.36 17Q2 14.72 2 12Q2 9.28 3.36 7Q4.72 4.72 7 3.36Q9.28 2 12 2Q14.72 2 17 3.36Q19.28 4.72 20.64 7Q22 9.28 22 12Q22 14.72 20.64 17Q19.28 19.28 17 20.64Q14.72 22 12 22ZM12 4.96Q11.6 5.04 11.28 5.32Q10.96 5.6 10.96 6V14Q11.04 14.4 11.32 14.68Q11.6 14.96 12 14.96Q12.4 14.96 12.72 14.68Q13.04 14.4 13.04 14V6Q13.04 5.6 12.72 5.28Q12.4 4.96 12 4.96ZM12 16.96Q12.4 16.96 12.72 17.28Q13.04 17.6 13.04 18Q12.96 18.4 12.68 18.68Q12.4 18.96 12 18.96Q11.6 18.96 11.32 18.68Q11.04 18.4 11.04 18Q11.04 17.6 11.32 17.32Q11.6 17.04 12 17.04Z" />
        </symbol>
        <symbol id="li-image" viewBox="0 0 24 24">
          <path fill="currentColor" stroke="none" d="M19.04 0H5.04Q3.68 0 2.52 0.68Q1.36 1.36 0.68 2.52Q0 3.68 0 4.96V18.96Q0 20.32 0.68 21.48Q1.36 22.64 2.52 23.32Q3.68 24 4.96 24H19.04Q20.32 24 21.48 23.32Q22.64 22.64 23.32 21.48Q24 20.32 24 19.04V4.96Q24 3.68 23.32 2.52Q22.64 1.36 21.48 0.68Q20.32 0 19.04 0ZM5.04 2H19.04Q20.24 2 21.12 2.88Q22 3.76 22 5.04V18.96Q22 19.68 21.68 20.32L12.56 11.12Q11.84 10.4 10.92 10.04Q10 9.68 9 9.68Q8 9.68 7.08 10.04Q6.16 10.4 5.44 11.12L2 14.56V4.96Q2 3.76 2.88 2.88Q3.76 2 4.96 2ZM5.04 22Q3.76 22 2.88 21.12Q2 20.24 2 19.04V17.44L6.88 12.56Q7.76 11.68 9 11.68Q10.24 11.68 11.12 12.56L20.32 21.68Q19.68 22 19.04 22ZM16 10.48Q17.44 10.48 18.48 9.48Q19.52 8.48 19.52 7Q19.52 5.52 18.48 4.52Q17.44 3.52 16 3.52Q14.56 3.52 13.52 4.52Q12.48 5.52 12.48 7Q12.48 8.48 13.52 9.48Q14.56 10.48 16 10.48ZM16 5.52Q16.64 5.52 17.08 5.96Q17.52 6.4 17.52 7Q17.52 7.6 17.08 8.04Q16.64 8.48 16 8.48Q15.36 8.48 14.92 8.04Q14.48 7.6 14.48 7Q14.48 6.4 14.92 5.96Q15.36 5.52 16 5.52Z" />
        </symbol>
        <symbol id="li-verify" viewBox="0 0 24 24">
          <path fill="currentColor" stroke="none" d="M18.56 2.16 12.32 0.08Q12 -0.08 11.68 0.08L5.44 2.16Q3.92 2.64 2.96 3.96Q2 5.28 2 6.88V12Q2 15.36 4.4 18.4Q6.16 20.64 8.96 22.4Q10.4 23.36 11.6 23.92Q12 24.08 12.4 23.92Q13.6 23.36 15.04 22.4Q17.84 20.64 19.6 18.4Q22 15.36 22 12V6.88Q22 5.28 21.04 3.96Q20.08 2.64 18.56 2.16ZM20 12Q20 14.48 18.32 16.8Q17.04 18.56 14.8 20.16Q13.44 21.12 12 21.92Q10.56 21.12 9.2 20.16Q6.96 18.56 5.68 16.8Q4 14.48 4 12V6.88Q4 5.92 4.56 5.12Q5.12 4.32 6.08 4L12 2.08L17.92 4Q18.88 4.32 19.44 5.12Q20 5.92 20 6.88ZM15.28 8.32 11.12 12.48 8.88 10.16Q8.48 9.76 7.92 9.88Q7.36 10 7.2 10.56Q7.04 11.12 7.44 11.52L9.76 13.92Q10.24 14.56 11.04 14.56H11.12Q11.92 14.56 12.48 14L16.72 9.76Q17.04 9.44 17.04 9Q17.04 8.56 16.72 8.28Q16.4 8 16 8Q15.6 8 15.28 8.32Z" />
        </symbol>
      </svg>

      <div className="hero">
        <div>
          <h1>
            긴{' '}
            <span className="flip">
              <span key={flip.k} className={flip.out ? 'out' : flip.moved ? 'inn' : undefined}>
                {FLIP_WORDS[flip.k]}
              </span>
            </span>
            도<br />
            짧은 문장도 <strong>정확하게</strong>,<br />
            <strong>카드뉴스</strong>로 완벽하게!
          </h1>
          <p className="lead">글을 붙여넣기만 하면 카드뉴스가 완성돼요. 카드마다 근거가 된 원문 문장이 함께 붙고, 원문과 달라진 곳은 CardSync가 먼저 찾아 알려 드려요. 오늘의 소재에서 글을 고르고, 완성한 카드를 인스타그램에 바로 올릴 수도 있어요.</p>
          <div className="cta">
            <button className="btn primary shine" onClick={onStart}>
              원문 붙여넣고 시작하기
              <Icon id="right" />
            </button>
          </div>
        </div>
        <div className="demo" aria-hidden="true">
          <div className="doc">
            <b>‘청년내일저축계좌’ 접수</b>
            <mark style={v({ '--c': '#dbe9ff', '--d': '.4s' })}>월 10만 원을 3년간 꾸준히 저축하면</mark> 본인 저축금 360만 원에 정부 지원금이 더해져 총 1440만 원과 이자를 받을 수 있다. 보건복지부는{' '}
            <mark style={v({ '--c': '#ffe7c4', '--d': '.9s' })}>이달 4일부터 20일까지</mark> 신규 가입자 2만 5000명을 모집한다. 기존에는 기준 중위소득 100% 이하 청년까지 가입이 가능했으나,{' '}
            <mark style={v({ '--c': '#daf1e3', '--d': '1.4s' })}>올해부터는 차상위계층 청년 중심</mark>으로 지원을 집중한다.
          </div>
          <div className="fan">
            {(
              [
                ['C4', '0s', '-44px', '-9deg'],
                ['C7', '.15s', '0px', '0deg'],
                ['C1', '.3s', '44px', '9deg'],
              ] as const
            ).map(([id, d, x, r]) => (
              <div key={id} className="mini" style={v({ '--d': d, '--x': x, '--r': r })}>
                <Card id={id} scale={0.8} />
              </div>
            ))}
          </div>
          <div className="chip-glass">
            <Icon id="check" />
            숫자 3개, 원문 그대로 옮겼어요
          </div>
        </div>
      </div>

      <div className="probs" id="probs">
        <h2 className="sec-h rv">글을 줄이면 사실이 조금씩 바뀌어요</h2>
        <p className="sec-p rv">보도자료 한 편을 카드 몇 장으로 줄이다 보면 조건이 빠지고 숫자가 틀어져요. 자주 생기는 세 가지를 CardSync가 어떻게 잡아내는지 보여 드릴게요.</p>
        <div className="pgrid">
          <article className="pr" data-k="0">
            <h3>조건이 빠졌어요</h3>
            <p className="pr-why">카드만 보면 소득만 맞으면 누구나 받는 것처럼 읽혀요.</p>
            <div className="pr-card" aria-label="카드뉴스 예시">
              <span className="pr-tag">청년내일저축계좌</span>
              <p className="pr-txt">
                <span className="pr-fix pr-ins">
                  <svg className="pr-caret" viewBox="0 0 14 11" aria-hidden="true">
                    <path d="M1.5 10L7 1.5 12.5 10" />
                  </svg>
                  <em>일하는 청년이</em>
                </span>
                월 10만 원 저축하면
                <br />
                3년 뒤 최대 1440만 원
              </p>
              <div className="pr-meta">
                <span>출처: 대한민국 정책브리핑</span>
                <span>1/7</span>
              </div>
            </div>
            <p className="pr-found">
              <Icon id="verify" />
              CardSync가 찾았어요: 빠진 조건
            </p>
            <p className="pr-src">
              <b>원문 1번 문장</b>“…기준 중위소득 50% 이하의 <mark>일하는 청년이</mark> 매월 10만 원을 저축하면…”
            </p>
          </article>
          <article className="pr" data-k="1">
            <h3>숫자가 바뀌었어요</h3>
            <p className="pr-why">20일이 2일로 바뀌어도 카드만 봐서는 알아채기 어려워요.</p>
            <div className="pr-card" aria-label="카드뉴스 예시">
              <span className="pr-tag">모집 안내</span>
              <p className="pr-txt">
                이달 4~
                <span className="pr-fix pr-del">
                  2일<em>20일</em>
                </span>{' '}
                접수
                <br />
                2만 5000명 모집
              </p>
              <div className="pr-meta">
                <span>출처: 대한민국 정책브리핑</span>
                <span>7/7</span>
              </div>
            </div>
            <p className="pr-found">
              <Icon id="verify" />
              CardSync가 찾았어요: 바뀐 숫자
            </p>
            <p className="pr-src">
              <b>원문 2번 문장</b>“보건복지부는 이달 4일부터 <mark>20일까지</mark> … 신규 가입자 2만 5000명을 모집한다고 밝혔다.”
            </p>
          </article>
          <article className="pr cite" data-k="2">
            <h3>근거를 다시 찾아야 해요</h3>
            <p className="pr-why">문구를 고칠 때마다 원문을 처음부터 다시 읽게 돼요.</p>
            <div className="pr-card" aria-label="카드뉴스 예시">
              <span className="pr-tag">청년내일저축계좌</span>
              <p className="pr-txt">
                <span className="pr-cite">
                  본인 저축금 360만 원에
                  <br />
                  정부 지원금이 더해져요
                </span>
              </p>
              <div className="pr-meta">
                <span>출처: 대한민국 정책브리핑</span>
                <span>2/7</span>
              </div>
            </div>
            <p className="pr-found">
              <Icon id="verify" />
              CardSync가 붙여 줘요: 근거 문장
            </p>
            <p className="pr-src">
              <b>원문 4번 문장</b>“월 10만 원을 3년간 꾸준히 저축하면 <mark>본인 저축금 360만 원에 정부 지원금이 더해져</mark>…”
            </p>
          </article>
        </div>
        <p className="pr-end rv">CardSync는 카드를 올리기 전에 문구를 원문과 맞춰 보고, 달라진 곳을 이렇게 짚어 드려요.</p>
      </div>

      <div className="layers" id="layers">
        <h2 className="rv">원문에서 카드까지, 세 겹으로 이어져요</h2>
        <div className="lctl" id="lctl">
          <button>원문</button>
          <Icon id="right" />
          <button>정보 묶음</button>
          <Icon id="right" />
          <button>카드뉴스</button>
        </div>
        <div className="lstage stacked" id="lstage">
          <div className="layer l-src">
            <div className="lh">
              <b>원문</b>
              <span>{SENTENCES.length}문장</span>
            </div>
            <div className="lsrc">
              {SENTENCES.slice(0, 9).map((s, k) => {
                const i = groupOf[s.id],
                  on = GROUPS[i] && SELECTED.has(GROUPS[i].id)
                return (
                  <Fragment key={s.id}>
                    <sup>{k + 1}</sup>
                    <span className={on ? 'hl' : ''} style={v({ '--c': on ? GROUP_COLORS[i][0] : 'transparent', '--k': k })}>
                      {s.text}
                    </span>{' '}
                  </Fragment>
                )
              })}
            </div>
          </div>
          <div className="layer l-grp">
            <div className="lh">
              <b>정보 묶음</b>
              <span>이야기 {GROUPS.length}개</span>
            </div>
            <div className="lgrp">
              {GROUPS.map((g, i) => (
                <div key={g.id} className={SELECTED.has(g.id) ? '' : 'off'} style={v({ '--d': GROUP_COLORS[i][1], '--k': i })}>
                  <i />
                  <span className="gdot" style={v({ '--gc': GROUP_COLORS[i][1] })} />
                  {g.title}
                  <small>{g.sids.length}문장</small>
                </div>
              ))}
            </div>
          </div>
          <div className="layer l-card">
            <div className="lh">
              <b>카드뉴스</b>
              <span>7장</span>
            </div>
            <div className="lcards">
              {(
                [
                  ['C4', 'l'],
                  ['C6', 'r'],
                  ['C1', 'c'],
                ] as const
              ).map(([id, p]) => (
                <Card key={id} id={id} scale={0.5} p={p} />
              ))}
            </div>
          </div>
        </div>
        <div className="lcap" id="lcap" aria-live="polite">
          <b />
          <p />
        </div>
      </div>

      <div className="bench" id="bench">
        <div className="bench-head">
          <div>
            <h2>같은 원문으로 만들어 비교했어요</h2>
            <p>
              원문 <b>nn건</b>을 네 서비스에 똑같이 넣고, 나온 카드를 같은 기준으로 채점했어요.
            </p>
          </div>
          <span className="tempflag">임시 값이에요. 실제 측정 결과가 아니에요.</span>
        </div>
        <div className="bench-grid">
          {METRICS.map((m) => {
            const max = Math.max(...BENCH.map((s) => s[m.key]))
            return (
              <div key={m.key} className="metric" data-metric={m.key}>
                <div className="metric-top">
                  <b>{m.label}</b>
                  <span>{m.hint}</span>
                </div>
                <div className="rows" style={{ height: BENCH.length * ROW_H }}>
                  {BENCH.map((s, i) => (
                    <div key={s.n} className={'row' + (s.us ? ' us' : '')} style={{ top: i * ROW_H }} data-i={i}>
                      <span className="nm">{s.n}</span>
                      <div className="lane">
                        <div className="fill" style={{ width: (s[m.key] / max) * 100 + '%' }} />
                      </div>
                      <span className="val">{s[m.key]}%</span>
                      {s.us ? <span className="rank1">1위</span> : null}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <p className="cond">원문 nn건, 카드 n장 고정, 글자 수 한도 동일. 같은 AI 모델이 같은 기준으로 채점했고, nn건은 사람이 직접 확인했어요.</p>
      </div>

      <div className="trust" id="trust">
        <div>
          <h2 className="sec-h rv">출처는 알아서 붙어요</h2>
          <p className="sec-p rv">기관의 글을 카드로 옮길 때 가장 신경 쓰이는 게 출처와 저작권이죠. CardSync가 대신 챙겨요.</p>
          <ul className="tlist">
            {[
              ['모든 카드에 원문 출처가 들어가요', '카드 아래에 어느 기관의 글인지 자동으로 적어요.'],
              ['공공누리 조건에 맞춰 써요', '출처만 밝히면 쓸 수 있는 공공누리 제1유형 조건을 지켜요.'],
              ['허락이 필요한 사진은 쓰지 않아요', '원문에 실린 사진 중 저작권자 허락이 필요한 사진은 사용 불가로 표시하고 카드에 넣지 않아요.'],
              ['카드 사진은 작가까지 밝혀요', '무료로 쓸 수 있는 사진을 고르고 사진 작가를 출처 기록에 남겨요.'],
              ['출처 기록을 파일로 받아요', '카드마다 어떤 원문 문장과 사진을 썼는지 정리한 파일을 함께 내려받아요.'],
            ].map(([b, s]) => (
              <li key={b}>
                <span className="tic">
                  <svg viewBox="0 0 24 24">{TICK}</svg>
                </span>
                <div>
                  <b>{b}</b>
                  <span>{s}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="tvis">
          <div className="tcard">
            <Card id="C1" scale={1.05} />
            <span className="tmeta" />
          </div>
          <span className="ttag wglass ph" style={v({ '--k': 0, top: '34px', right: '22px' })}>
            <Icon id="image" />
            사진: Towfiqu barbhuiya · Unsplash
          </span>
          <span className="ttag wglass no" style={v({ '--k': 1, top: '150px', left: '18px' })}>
            <Icon id="alert" />
            원문 사진 2장은 허락이 필요해 뺐어요
          </span>
          <span className="ttag wglass ok" style={v({ '--k': 2, bottom: '36px', left: '24px' })}>
            <Icon id="check" />
            출처: 대한민국 정책브리핑
          </span>
        </div>
      </div>

      <div className="start" id="start">
        <h2 className="sec-h">세 단계면 첫 카드뉴스가 나와요</h2>
        <p className="sec-p">처음 쓰는 분도 화면 안내만 따라가면 돼요.</p>
        <ol className="s3 wglass">
          <li>
            <b>구글 계정으로 로그인</b>
            <span>따로 가입하지 않아도 돼요.</span>
          </li>
          <li>
            <b>글 붙여넣고 이야기 고르기</b>
            <span>보도자료나 공지문을 붙여 넣거나 오늘의 소재에서 가져와, 카드에 담을 이야기를 골라요.</span>
          </li>
          <li>
            <b>원문과 맞춰 보고 저장·게시</b>
            <span>원문과 다른 곳이 없는지 확인한 카드를 이미지로 받거나 인스타그램에 바로 올려요.</span>
          </li>
        </ol>
        <div className="cta2">
          <GoogleButton onClick={onStart} />
        </div>
      </div>
    </section>
  )
}
