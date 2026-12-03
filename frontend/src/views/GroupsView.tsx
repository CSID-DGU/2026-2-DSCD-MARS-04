import { useState } from 'react'
import Bar from '../components/common/Bar'
import Head from '../components/common/Head'
import Icon from '../components/common/Icon'
import type { Workflow } from '../hooks/useWorkflow'
import { COLORS } from '../lib/colors'

const num = (sid: string) => sid.slice(1)

export default function GroupsView({ wf }: { wf: Workflow }) {
  const doc = wf.document!
  const [focus, setFocus] = useState<number | null>(null)
  const groupOf = new Map(doc.groups.flatMap((g, gi) => g.sentence_ids.map((s) => [s, gi] as const)))
  const color = (gi: number) => COLORS[gi % COLORS.length][1]
  const chosen = doc.groups.filter((g) => wf.selected.has(g.group_id))
  const m = chosen.reduce((a, g) => a + g.sentence_ids.length, 0)

  return (
    <div className="view">
      <Head title="어떤 이야기를 카드에 담을까요?" lead={`글을 이야기 ${doc.groups.length}개로 나눠 뒀어요. 고른 이야기의 문장에 밑줄이 그어지고, 그 문장만 카드에 들어가요.`} />
      <div className="pick-grid">
        <div className="wsrc">
          <div className="wsrc-h">
            <b>{doc.source.title}</b>
            {doc.source.source_url ? (
              <a href={doc.source.source_url} target="_blank" rel="noopener">
                원문 보기 ↗
              </a>
            ) : null}
          </div>
          {doc.sentences.map((t) => {
            const gi = groupOf.get(t.sentence_id)
            if (gi == null)
              return (
                <span key={t.sentence_id} className="s none">
                  <sup>{num(t.sentence_id)}</sup>
                  {t.text}{' '}
                </span>
              )
            const g = doc.groups[gi]
            const cls = ['s gin', wf.selected.has(g.group_id) ? '' : 'off', focus === gi ? 'hl' : ''].join(' ')
            return (
              <span
                key={t.sentence_id}
                className={cls}
                style={{ ['--gc' as string]: color(gi) }}
                onClick={() => wf.toggleGroup(g.group_id)}
                onMouseEnter={() => setFocus(gi)}
                onMouseLeave={() => setFocus(null)}
              >
                <sup>{num(t.sentence_id)}</sup>
                {t.text}{' '}
              </span>
            )
          })}
        </div>
        <div className="glist">
          <div className="glist-h">
            <button onClick={wf.selectAll}>모두 고르기</button>
            <button onClick={wf.selectNone}>모두 빼기</button>
          </div>
          {doc.groups.map((g, gi) => {
            const on = wf.selected.has(g.group_id)
            return (
              <button
                key={g.group_id}
                className={`g ${on ? 'on' : ''} ${focus === gi ? 'hl' : ''}`}
                aria-pressed={on}
                style={{ ['--gc' as string]: color(gi) }}
                onClick={() => wf.toggleGroup(g.group_id)}
                onMouseEnter={() => setFocus(gi)}
                onMouseLeave={() => setFocus(null)}
                onFocus={() => setFocus(gi)}
                onBlur={() => setFocus(null)}
              >
                <span className="box">
                  <Icon name="check" />
                </span>
                <span>
                  <b>
                    <i className="gdot" />
                    {g.topic || g.headline}
                  </b>
                  <small>{g.sentence_ids.map(num).join('·')}번 문장</small>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {wf.error ? (
        <p className="err" role="alert">
          {wf.error}
        </p>
      ) : null}
      <Bar
        info={
          chosen.length ? (
            <>
              이야기 <b>{chosen.length}개</b>, 원문 <b>{m}문장</b>이 카드에 들어가요
            </>
          ) : (
            '이야기를 하나 이상 골라 주세요'
          )
        }
      >
        <button className="btn" onClick={() => wf.go(0)}>
          <Icon name="left" />
          원문 다시 넣기
        </button>
        <button className="btn primary" onClick={wf.generate} disabled={!chosen.length}>
          <Icon name="spark" />
          카드 만들기
          <Icon name="right" />
        </button>
      </Bar>
    </div>
  )
}
