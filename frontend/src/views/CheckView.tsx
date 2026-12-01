import { useEffect, useState } from 'react'
import CardFrame from '../components/card/CardFrame'
import Bar from '../components/common/Bar'
import Icon from '../components/common/Icon'
import Marks from '../components/common/Marks'
import { DOT, STATUS } from '../components/common/status'
import { cardText } from '../api/mock'
import type { Workflow } from '../hooks/useWorkflow'
import type { Card, CardFields } from '../types/domain'

const pick = (c: CardFields) => JSON.stringify([c.category, c.title, c.body, c.cta, c.items, c.left, c.right].map((v) => v ?? null))
const isProblem = (c: Card) => c.status === 'warn' || c.status === 'bad'
const SHORT: Record<Card['status'], string> = { ok: '같아요', warn: '확인 필요', bad: '달라요', pending: '다시 확인', unchecked: '미검사' }

function Pill({ card, short }: { card: Card; short?: boolean }) {
  if (!card.sids.length) return <span className="wpill stale">검사 대상 아님</span>
  const s = card.status
  return (
    <span className={`wpill ${DOT[s] || 'stale'}`}>
      {s === 'ok' ? <Icon name="check" /> : s === 'warn' || s === 'bad' ? <Icon name="alert" /> : null}
      {short ? SHORT[s] : STATUS[s].label}
    </span>
  )
}

function Sources({ card, sentences }: { card: Card; sentences: Map<string, string> }) {
  return (
    <div className="srcs">
      {card.sids.map((id) => (
        <p key={id}>
          <b>{id.slice(1)}번</b>
          {sentences.get(id)}
        </p>
      ))}
    </div>
  )
}

function Detail({ card, i, n, wf }: { card: Card; i: number; n: number; wf: Workflow }) {
  const sentences = new Map(wf.document?.sentences.map((s) => [s.sentence_id, s.text]))
  const v = card.status
  const ck = card.check
  const live = (v === 'ok' || v === 'warn' || v === 'bad') && ck
  const issues = live ? ck.issues : []
  const canRepair = isProblem(card) && !!card.repair && pick({ ...card, ...card.repair.fields }) !== pick(card)
  const edit = () => (wf.setCurrent(i), wf.go(2))
  const [typed, setTyped] = useState<Partial<CardFields> | null>(null)
  // AI 제안 문구를 카드 위에 한 글자씩 써 넣은 뒤 실제로 저장한다
  const fixWithAi = async () => {
    const f = card.repair!.fields as Record<string, unknown>
    const keys = Object.keys(f).filter((k) => typeof f[k] === 'string' && f[k] !== (card as unknown as Record<string, unknown>)[k])
    const total = Math.max(1, ...keys.map((k) => (f[k] as string).length))
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      for (let n = 0; n <= total; n += Math.max(1, Math.ceil(total / 45))) {
        setTyped(Object.fromEntries(keys.map((k) => [k, (f[k] as string).slice(0, n)])))
        await new Promise((r) => setTimeout(r, 35))
      }
    setTyped(card.repair!.fields)
    await wf.applyRepair(card.card_id)
    setTyped(null)
  }
  // 원문 구간이 들어 있는 문장을 찾아 그 문장만 보여 준다. 못 찾으면 근거 문장 전체
  const sourceOf = (span: string) => {
    const hit = card.sids.find((id) => span && sentences.get(id)?.includes(span))
    return hit ? { label: `원문 ${hit.slice(1)}번 문장`, text: sentences.get(hit)! } : { label: '근거 원문', text: card.sids.map((id) => sentences.get(id)).filter(Boolean).join(' ') }
  }

  return (
    <div className="dgrid">
      <button className={`wthumb ${typed ? 'typing' : ''}`} style={{ padding: 0, border: 0 }} onClick={edit} disabled={!!typed} aria-label={`카드 ${i + 1} 다듬기`}>
        <CardFrame card={typed ? { ...card, ...typed } : card} index={i} total={n} width={270} />
      </button>
      <div>
        <Pill card={card} />
        {!card.sids.length ? (
          <p className="hint">원문 문장 없이 만든 표지·마무리 카드예요. 원문과 맞춰 보지 않아요.</p>
        ) : v === 'unchecked' ? (
          <>
            <p className="hint">아직 원문과 맞춰 보지 않았어요. 이 카드에 쓰인 원문 문장이에요.</p>
            <Sources card={card} sentences={sentences} />
          </>
        ) : v === 'pending' ? (
          <>
            <p className="hint">문구가 바뀌어 이전 결과는 지웠어요. 아래 &lsquo;고친 카드 다시 맞춰 보기&rsquo;를 눌러 주세요.</p>
            <Sources card={card} sentences={sentences} />
          </>
        ) : isProblem(card) && ck ? (
          <>
            <h2 className="dtitle">{ck.summary || '원문과 다른 곳이 있어요'}</h2>
            {issues.map((x, j) => {
              const src = sourceOf(x.source_span)
              return (
                <div key={j} className="issue">
                  <h3>{x.type}</h3>
                  <p className="why">{x.explanation}</p>
                  <div className="diff">
                    <small>{src.label}</small>
                    <Marks text={src.text} spans={[{ text: x.source_span, cls: 'miss', key: String(j) }]} />
                  </div>
                  <div className="diff">
                    <small>카드 문구</small>
                    <Marks text={cardText(card)} spans={[{ text: x.card_span, cls: 'chg', key: String(j) }]} />
                  </div>
                </div>
              )
            })}
            {ck.completeness?.map((x, j) => (
              <div key={`c${j}`} className="issue">
                <h3>{x.type}</h3>
                <p className="why">
                  {x.explanation}
                  {x.missing_elements?.length ? ` (빠진 내용: ${x.missing_elements.join(', ')})` : ''}
                </p>
              </div>
            ))}
            {ck.feedback?.map((f, j) => (
              <div key={`f${j}`} className="issue">
                <h3>{f.title}</h3>
                <p className="why">{f.description}</p>
              </div>
            ))}
            {canRepair ? (
              <div className="diff">
                <small>AI 제안</small>
                <span className="ins">{cardText({ ...card, ...card.repair!.fields })}</span>
              </div>
            ) : null}
            <div className="actions">
              {canRepair ? (
                <button className="btn primary" onClick={fixWithAi} disabled={!!typed}>
                  <Icon name="spark" />
                  AI 제안대로 고치기
                </button>
              ) : null}
              <button className="btn" onClick={edit}>
                <Icon name="edit" />
                직접 고치기
              </button>
            </div>
          </>
        ) : (
          <>
            {ck?.summary ? <p className="okmsg">{ck.summary}</p> : null}
            <p className="hint">이 카드에 쓰인 원문 문장이에요.</p>
            <Sources card={card} sentences={sentences} />
          </>
        )}
        {live && ck.lint?.length ? <p className="note">글자 수 한도를 넘었어요 · {ck.lint.map((x) => x.replace(/^C\d+\./, '')).join(', ')}</p> : null}
        {live && ck.by ? (
          <p className="judge">
            판정: {ck.by === 'rule' ? '숫자 규칙' : 'AI'}
            {ck.factuality_status ? ` · ${ck.factuality_status}` : ''}
            {ck.checker ? ` · ${ck.checker}` : ''}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export default function CheckView({ wf }: { wf: Workflow }) {
  const cs = wf.cards
  const n = cs.length
  const prob = cs.filter(isProblem).length
  const pend = cs.filter((c) => c.sids.length && (c.status === 'pending' || c.status === 'unchecked')).length
  const unc = cs.filter((c) => c.sids.length && c.status === 'unchecked').length
  const same = cs.filter((c) => !c.sids.length || c.status === 'ok').length
  const [focus, setFocus] = useState(() => (cs.find(isProblem) ?? cs[0])?.card_id)
  const fi = Math.max(0, cs.findIndex((c) => c.card_id === focus))

  // 원문 구간과 카드 구간 중 하나를 가리키면 짝을 함께 강조한다
  useEffect(() => {
    const h = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      document.querySelectorAll('.issue .hl').forEach((x) => x.classList.remove('hl'))
      const issue = target.closest('.issue')
      const t = target.closest<HTMLElement>('mark[data-k]')
      if (issue && t) issue.querySelectorAll('mark').forEach((x) => x.classList.add('hl'))
    }
    document.addEventListener('mouseover', h)
    return () => document.removeEventListener('mouseover', h)
  }, [])

  const title = wf.checkFailed
    ? '원문과 맞춰 보지 못했어요'
    : prob
      ? `${n}장 중 ${same}장은 원문과 같아요. ${prob}장만 손보면 돼요.`
      : pend
        ? unc === pend
          ? `아직 원문과 맞춰 보지 않은 카드가 ${pend}장 있어요`
          : `고친 카드 ${pend}장을 다시 맞춰 봐야 해요`
        : `${n}장 모두 원문과 같아요`

  return (
    <div className="view">
      <div className="summary">
        <h1>{title}</h1>
        {!wf.checkFailed && !prob && !pend ? (
          <span className="wpill ok">
            <Icon name="check" />
            바로 올려도 돼요
          </span>
        ) : null}
      </div>
      {wf.checkFailed || wf.error ? (
        <div className="panel">
          <p className="stale-note" role="alert">
            {wf.error ?? '검사 서버의 응답이 없어 결과를 받지 못했어요. 잠시 후 다시 시도해 주세요.'}
          </p>
          <button className="btn primary" onClick={() => wf.inspect()}>
            <Icon name="verify" />
            다시 맞춰 보기
          </button>
        </div>
      ) : (
        <div className="check-grid">
          <div className="clist">
            {cs.map((c, i) => (
              <button key={c.card_id} className={`crow ${i === fi ? 'on' : ''}`} onClick={() => setFocus(c.card_id)}>
                <CardFrame card={c} index={i} total={n} width={42} />
                <span className="t">
                  {i + 1}. {c.title.replace(/\n/g, ' ')}
                </span>
                <Pill card={c} short />
              </button>
            ))}
          </div>
          <div className="detail panel">{cs[fi] ? <Detail key={cs[fi].card_id} card={cs[fi]} i={fi} n={n} wf={wf} /> : null}</div>
        </div>
      )}
      <Bar
        info={
          prob ? (
            <>
              아직 <b>{prob}장</b>이 원문과 달라요. 그대로 넘어가도 되지만 고치고 가는 걸 권해요.
            </>
          ) : pend ? (
            <>
              <b>{pend}장</b>을 원문과 다시 맞춰 봐야 해요
            </>
          ) : wf.checkFailed ? (
            ''
          ) : (
            '모든 카드가 원문과 같아요'
          )
        }
      >
        <button className="btn" onClick={() => wf.go(2)}>
          <Icon name="left" />
          카드 다듬기
        </button>
        {pend || wf.checkFailed ? (
          <button className="btn" onClick={() => wf.inspect()}>
            <Icon name="verify" />
            고친 카드 다시 맞춰 보기
          </button>
        ) : null}
        <button className="btn primary" disabled={wf.checkFailed} onClick={() => wf.go(4)}>
          <Icon name="eye" />
          게시 미리보기
          <Icon name="right" />
        </button>
      </Bar>
    </div>
  )
}
