import { useEffect, useRef, useState } from 'react'
import type { BusyKind } from '../../hooks/useWorkflow'
import Icon from './Icon'

type Step = {
  v: number
  wait?: string
  busy?: BusyKind
  el?: () => Element | null | undefined
  t?: string | ((el: Element) => string)
  // 눌러도 다음으로 넘어가지 않고, 가리킬 대상이 없어질 때 넘어간다
  stay?: boolean
  // 안내 중에도 누를 수 있게 열어 둘 곳
  allow?: string
  // 눌러도 실제 동작(파일 받기·게시)은 하지 않고 다음 안내로만 넘어간다
  fake?: boolean
}

const $ = (s: string) => document.querySelector(s)
const btn = (t: string, any = false) => [...document.querySelectorAll<HTMLButtonElement>('main button, .wbar button')].find((b) => (any || !b.disabled) && b.textContent?.includes(t))
const problemRow = () => [...document.querySelectorAll('.crow')].find((r) => r.querySelector('.wpill.warn, .wpill.bad'))

const GUIDE: Step[] = [
  { v: 0, el: () => $('.xnav [aria-label="오늘의 소재"]'), t: '오늘의 소재에는 보도자료와 공지문이 하루 두 번 자동으로 모여요. 눌러 보세요.' },
  { v: 0, el: () => $('#srcAdd'), t: '자주 보는 기관 사이트를 내 출처로 등록하면 그곳 새 글도 함께 모아 줘요.', fake: true },
  { v: 0, el: () => $('.stog'), t: '출처마다 스위치로 내 목록에 보일지, 계속 모을지 정할 수 있어요.', fake: true },
  // 목록을 불러오는 동안 대상이 없으면 이 단계를 건너뛰므로 '불러오는 중' 문구를 대신 가리킨다
  { v: 0, el: () => btn('이 글로 만들기') ?? $('main .empty'), t: '마음에 드는 글을 고르면 원문이 채워진 채로 시작해요. 눌러 보세요.' },
  { v: 0, el: () => $('#analyze'), t: '원문은 직접 붙여 넣거나 주소로 넣어도 돼요. 준비됐으면 이 버튼을 눌러 다음으로 가요.' },
  { v: 1, el: () => $('.g'), t: '원문을 이야기 단위로 묶었어요. 카드에 넣고 싶지 않은 이야기는 눌러서 뺄 수 있어요. 하나 눌러 보세요.' },
  { v: 1, el: () => btn('카드 만들기'), t: '뺀 이야기는 다시 누르면 돌아와요. 이제 카드를 만들어 볼까요?', allow: '.g' },
  { v: 1, busy: 'generation', wait: '카드를 만드는 중이에요. 다 만들어질 때까지 잠시 기다려 주세요.' },
  { v: 2, el: () => document.querySelectorAll('.wthumb')[1], t: '만든 카드가 여기 모여 있어요. 2번 카드를 눌러 보세요.' },
  { v: 2, el: () => btn('원문과 맞춰 보기'), t: '문구를 고쳤다면 원문과 맞는지 다시 확인해요. 눌러 보세요.' },
  {
    v: 3,
    el: () => btn('AI 제안대로 고치기', true) ?? problemRow(),
    t: (el) => (el.classList.contains('crow') ? '고칠 카드가 더 있어요. 눌러서 살펴보세요.' : '원문과 다른 카드는 무엇이 다른지 알려 줘요. AI 제안대로 고쳐 보세요.'),
    stay: true,
    allow: '.crow',
  },
  { v: 3, el: () => btn('고친 카드 다시 맞춰 보기'), t: '고친 카드를 원문과 다시 맞춰 봐요.' },
  { v: 3, el: () => btn('게시 미리보기'), t: '올렸을 때 어떻게 보일지 확인하러 가요.' },
  { v: 4, el: () => $('[aria-label="다음 카드"]'), t: '버튼을 누르거나 카드를 밀어서 넘겨 볼 수 있어요.' },
  { v: 4, el: () => $('.pv-src'), t: '이 카드가 원문 어느 문장에서 왔는지 바로 볼 수 있어요.' },
  { v: 4, el: () => btn('저장·게시하러 가기'), t: '마음에 들면 저장하거나 게시하러 가요.', allow: '.sheet' },
  { v: 5, el: () => $('.thumbs'), t: '카드를 한 장만 받으려면 펼쳐진 카드를 눌러요.', fake: true },
  { v: 5, el: () => $('.save button.primary'), t: '카드를 이미지로 한 번에 받을 수 있어요. 안내 중에는 눌러도 파일이 받아지지 않아요.', fake: true },
  { v: 5, el: () => $('.dl button:not(.primary)'), t: '카드마다 어떤 원문 문장에서 왔는지 정리한 출처 기록도 받을 수 있어요.', fake: true },
  // 계정 미연결·장수 초과로 버튼이 없으면 영역 전체를 가리킨다
  { v: 5, el: () => btn('인스타그램에 올리기') ?? $('.igpost'), t: '인스타그램에 출처 캡션과 함께 바로 올릴 수도 있어요. 안내 중에는 눌러도 올라가지 않아요.', fake: true },
  { v: 5, el: () => $('.avatar-btn'), t: '만든 카드뉴스는 프로필 메뉴에 모여요. 눌러 보세요.' },
  { v: 5, el: () => [...document.querySelectorAll('.pmenu button')].find((b) => b.textContent?.includes('내 카드뉴스')), t: '내 카드뉴스에서 만든 카드뉴스와 고친 기록을 다시 볼 수 있어요.', fake: true },
]
const TOTAL = GUIDE.filter((s) => !s.wait).length
const SEEN = 'cardsync-guide'

export const guideSeen = () => {
  try {
    return !!localStorage.getItem(SEEN)
  } catch {
    return true
  }
}

/** 사용법 안내: 화면을 어둡게 덮고, 지금 눌러야 할 곳만 뚫어 말풍선으로 알려 준다. 그 밖의 클릭은 막는다 */
export default function Guide({ on, step, busy, onEnd }: { on: boolean; step: number; busy: BusyKind | null; onEnd: () => void }) {
  const [end, setEnd] = useState(false)
  const [toast, setToast] = useState(false)
  const r = {
    hole: useRef<HTMLDivElement>(null),
    ring: useRef<HTMLSpanElement>(null),
    hand: useRef<HTMLSpanElement>(null),
    tip: useRef<HTMLDivElement>(null),
    n: useRef<HTMLSpanElement>(null),
    txt: useRef<HTMLParagraphElement>(null),
    ban: useRef<HTMLDivElement>(null),
    banTxt: useRef<HTMLSpanElement>(null),
  }
  const st = useRef({ i: 0, el: null as Element | null, miss: 0, scrolled: null as Element | null, view: { step, busy } })

  const stop = (done: boolean) => {
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      /* 저장 못 해도 안내는 끝낸다 */
    }
    onEnd()
    if (done) setEnd(true)
    else {
      setToast(true)
      setTimeout(() => setToast(false), 2600)
    }
  }
  const stopRef = useRef(stop)
  useEffect(() => {
    st.current.view = { step, busy }
    stopRef.current = stop
  })

  useEffect(() => {
    if (!on) return
    const s0 = st.current
    s0.i = 0
    s0.miss = 0
    s0.scrolled = null
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const parts = [r.hole, r.tip, r.hand, r.ring].map((x) => x.current!)
    const next = () => {
      s0.i++
      s0.miss = 0
      s0.el = null
      if (s0.i >= GUIDE.length) stopRef.current(true)
    }
    const hide = () => {
      s0.el = null
      parts.forEach((x) => (x.style.visibility = 'hidden'))
    }
    let raf = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const s = GUIDE[s0.i]
      if (!s) return
      const { step: v, busy: b } = s0.view
      const ban = r.ban.current!
      if (s.wait) {
        hide()
        ban.style.visibility = b === s.busy ? 'visible' : 'hidden'
        r.banTxt.current!.textContent = s.wait
        // 로딩 창을 가리지 않게 창 바로 위에, 위쪽 공간이 모자라면 바로 아래에 둔다
        const panel = $('.busy-panel')?.getBoundingClientRect()
        if (panel) {
          const bh = ban.offsetHeight
          const above = panel.top - bh - 14
          ban.style.top = `${above >= 12 ? above : Math.min(panel.bottom + 14, innerHeight - bh - 12)}px`
        } else ban.style.top = ''
        if (!b && v > s.v) next()
        return
      }
      ban.style.visibility = 'hidden'
      const el = !b && v === s.v ? s.el?.() : null
      if (b || v !== s.v) return hide()
      if (!el || !el.getClientRects().length) {
        hide()
        s0.miss = s0.miss || now
        if (now - s0.miss > 900) next()
        return
      }
      s0.miss = 0
      // 가리킬 대상이 바뀔 때마다(같은 단계 안에서도) 화면 가운데로 옮긴다
      if (s0.scrolled !== el) {
        s0.scrolled = el
        if (!el.closest('.wbar, .app-header')) el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      }
      const box = el.getBoundingClientRect()
      const cx = box.left + box.width / 2
      const cy = box.top + Math.min(box.height / 2, 60)
      const [hole, tip, hand, ring] = parts
      // 숨어 있다가 처음 보일 때는 이전 자리에서 미끄러져 오지 않고 바로 그 자리에 놓는다
      hole.style.transition = tip.style.transition = s0.el ? '' : 'none'
      Object.assign(hole.style, { left: `${box.left - 6}px`, top: `${box.top - 6}px`, width: `${box.width + 12}px`, height: `${box.height + 12}px` })
      Object.assign(ring.style, { left: `${cx}px`, top: `${cy}px` })
      Object.assign(hand.style, { left: `${cx - 13}px`, top: `${cy - 4}px` })
      r.n.current!.textContent = `${GUIDE.slice(0, s0.i + 1).filter((x) => !x.wait).length} / ${TOTAL}`
      const text = typeof s.t === 'function' ? s.t(el) : (s.t ?? '')
      if (r.txt.current!.textContent !== text) r.txt.current!.textContent = text
      const th = tip.offsetHeight
      const tw = tip.offsetWidth
      const below = box.bottom + 56 + th < innerHeight
      tip.style.left = `${Math.min(Math.max(cx - tw / 2, 16), innerWidth - tw - 16)}px`
      tip.style.top = `${Math.min(Math.max(below ? box.bottom + 56 : box.top - th - 22, 16), innerHeight - th - 16)}px`
      parts.forEach((x) => (x.style.visibility = 'visible'))
      s0.el = el
    }
    raf = requestAnimationFrame(loop)

    const onClick = (e: MouseEvent) => {
      const t = e.target as Element
      if (t.closest('.gd-tip, input, textarea, select')) return
      const s = GUIDE[s0.i]
      if (s0.el?.contains(t)) {
        if (s.fake) {
          e.stopPropagation()
          e.preventDefault()
        }
        if (!s.stay) setTimeout(next, 0)
        return
      }
      if (s.allow && t.closest(s.allow)) return
      e.stopPropagation()
      e.preventDefault()
      r.tip.current?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 280 })
    }
    document.addEventListener('click', onClick, true)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('click', onClick, true)
    }
  }, [on])

  return (
    <>
      <div className="gd" hidden={!on}>
        <div className="gd-hole" ref={r.hole} />
        <span className="gd-ring" ref={r.ring} />
        <span className="gd-hand" ref={r.hand} aria-hidden="true">
          <Icon name="hand" />
        </span>
        <div className="gd-tip" ref={r.tip} role="dialog" aria-label="사용법 안내">
          <span className="gd-n" ref={r.n} />
          <p ref={r.txt} />
          <button className="gd-skip" onClick={() => stop(false)}>
            안내 그만 보기
          </button>
        </div>
        <div className="gd-banner" ref={r.ban}>
          <Icon name="megaphone" />
          <span ref={r.banTxt} />
        </div>
      </div>
      {end ? (
        <div className="gd-end">
          <div role="dialog" aria-label="안내 끝">
            <h2>사용법 안내를 마쳤어요</h2>
            <p>위쪽 &lsquo;사용법&rsquo; 버튼을 누르면 언제든 다시 볼 수 있어요.</p>
            <button className="btn primary" onClick={() => setEnd(false)}>
              확인
            </button>
          </div>
        </div>
      ) : null}
      <div className={`wtoast ${toast ? 'on' : ''}`} role="status">
        사용법은 위쪽 &lsquo;사용법&rsquo; 버튼에서 다시 볼 수 있어요
      </div>
    </>
  )
}
