import { useEffect, useRef, useState } from 'react'
import CardFrame from '../components/card/CardFrame'
import { sourceLabel } from '../components/card/util'
import Bar from '../components/common/Bar'
import Head from '../components/common/Head'
import Icon from '../components/common/Icon'
import type { Workflow } from '../hooks/useWorkflow'

const W = 300

export default function PreviewView({ wf }: { wf: Workflow }) {
  const n = wf.cards.length
  const k = Math.min(wf.reader, n - 1)
  const c = wf.cards[k]
  const s = wf.document!.source
  const [sheet, setSheet] = useState(false)
  const x0 = useRef<number | null>(null)
  const sentences = new Map(wf.document!.sentences.map((x) => [x.sentence_id, x.text]))
  const photos = [...new Map(wf.cards.filter((x) => x.image?.stage === 'unsplash').map((x) => [x.image!.id, x.image!])).values()]
  const show = (i: number) => {
    setSheet(false)
    wf.setReader((i + n) % n)
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') show(k + 1)
      if (e.key === 'ArrowLeft') show(k - 1)
    }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  })

  // 원문을 펼쳐 보는 동안에는 넘기지 않는다
  useEffect(() => {
    if (sheet) return
    const t = setTimeout(() => show(k + 1), 3200)
    return () => clearTimeout(t)
  })

  return (
    <div className="view">
      <Head title="올리면 이렇게 보여요" lead="옆으로 넘겨 보세요. 원문과 맞춰 본 카드에는 확인 표시가 붙어요." />
      <div className="pv">
        <div className="phone">
          <div className="ig">
            <img src="/logo.svg" alt="" />
            cardsync.official
          </div>
          <div
            className="pvport"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button,.sheet')) return
              x0.current = e.clientX
            }}
            onPointerUp={(e) => {
              if (x0.current === null) return
              const dx = e.clientX - x0.current
              x0.current = null
              if (Math.abs(dx) > 30) show(k + (dx < 0 ? 1 : -1))
            }}
          >
            <div className="track" style={{ transform: `translateX(${-k * W}px)` }}>
              {wf.cards.map((x, i) => (
                <div key={x.card_id}>
                  <CardFrame card={x} index={i} total={n} width={W} />
                  {x.sids.length && x.status === 'ok' ? (
                    <span key={i === k ? `on${k}` : 'off'} className={`stamp ${i === k ? 'go' : ''}`}>
                      <Icon name="check" />
                      원문 확인
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
            <span className="pv-count glass-dark">
              {k + 1}/{n}
            </span>
            {c.sids.length ? (
              <button className="pv-src glass-dark" onClick={() => setSheet(true)}>
                <Icon name="doc" />
                원문 보기
              </button>
            ) : null}
            <div className={`sheet glass ${sheet ? 'on' : ''}`}>
              <div className="sheet-h">
                <b>이 카드가 가져온 원문</b>
                <button onClick={() => setSheet(false)} aria-label="닫기">
                  <Icon name="x" />
                </button>
              </div>
              <div className="srcs">
                {c.sids.map((id) => (
                  <p key={id}>
                    <b>{id.slice(1)}번</b>
                    {sentences.get(id)}
                  </p>
                ))}
              </div>
            </div>
          </div>
          <div className="wdots">
            {wf.cards.map((x, i) => (
              <i key={x.card_id} className={i === k ? 'on' : ''} onClick={() => show(i)} />
            ))}
          </div>
        </div>
        <div className="pvctl">
          <button className="btn small" onClick={() => show(k - 1)} aria-label="이전 카드">
            <Icon name="left" />
          </button>
          <span className="num">
            {k + 1} / {n}
          </span>
          <button className="btn small" onClick={() => show(k + 1)} aria-label="다음 카드">
            <Icon name="right" />
          </button>
        </div>
        <div className="credit">
          <p>
            게시 글에 함께 넣을 출처: {sourceLabel(s)} 「{s.title}」{s.date ? `(${s.date})` : ''} {s.license ? `· ${s.license}` : ''}
          </p>
          {photos.length ? (
            <p>
              {photos.map((p, i) => (
                <span key={p.id ?? i}>
                  {i ? ' · ' : ''}사진:{' '}
                  <a href={p.author_url} target="_blank" rel="noopener">
                    {p.author}
                  </a>{' '}
                  /{' '}
                  <a href="https://unsplash.com/?utm_source=cardsync&utm_medium=referral" target="_blank" rel="noopener">
                    Unsplash
                  </a>
                </span>
              ))}
            </p>
          ) : null}
        </div>
      </div>
      <Bar>
        <button className="btn" onClick={() => (wf.setCurrent(k), wf.go(2))}>
          <Icon name="left" />이 카드 다시 고치기
        </button>
        <button className="btn primary" onClick={() => wf.go(5)}>
          <Icon name="download" />
          저장·게시하러 가기
          <Icon name="right" />
        </button>
      </Bar>
    </div>
  )
}
