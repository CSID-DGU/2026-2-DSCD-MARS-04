import { useEffect, useState } from 'react'
import type { MyDocument } from '../api'
import Bar from '../components/common/Bar'
import Icon from '../components/common/Icon'
import { Avatar, type Profile } from '../components/common/ProfileMenu'
import { STEP_NAMES, type Workflow } from '../hooks/useWorkflow'

const day = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? '오늘' : `${d.getMonth() + 1}.${d.getDate()}`
}
const when = (iso: string | null) => (iso ? `${day(iso)} ${new Date(iso).toTimeString().slice(0, 5)}` : '')
const cardNo = (id: string) => `${id.replace(/\D/g, '')}번 카드`

function Pill({ d }: { d: MyDocument }) {
  if (d.remaining.length)
    return (
      <span className="wpill warn">
        <Icon name="alert" />
        원문과 다른 문구 {d.remaining.length}개 남음
      </span>
    )
  if (d.unchecked) return <span className="wpill stale">아직 맞춰 보지 않았어요</span>
  return (
    <span className="wpill ok">
      <Icon name="check" />
      모두 원문과 같아요
    </span>
  )
}

function Row({ d, onOpen }: { d: MyDocument; onOpen: () => void }) {
  const [on, setOn] = useState(false)
  const id = `me-${d.document_id}`
  return (
    <div className="rdoc">
      <button className="rrow" aria-expanded={on} aria-controls={id} onClick={() => setOn((v) => !v)}>
        <span>
          <b>{d.title}</b>
          <small>
            {day(d.created_at)} · 카드 {d.card_count}장{d.fixes.length ? ` · 고친 문구 ${d.fixes.length}개` : ''}
          </small>
        </span>
        <Pill d={d} />
        <Icon name="chevronDown" className="ico chev" />
      </button>
      {on ? (
        <div className="rdetail" id={id}>
          {d.remaining.length || d.unchecked ? null : (
            <button className="btn small ropen" onClick={onOpen}>
              카드 열어 고치기
            </button>
          )}
          {d.remaining.length || d.unchecked ? (
            <div className="rleft">
              {d.remaining.length ? (
                <ul>
                  {d.remaining.map((r) => (
                    <li key={`${r.card_id}-${r.field_path}`}>
                      <small>
                        아직 안 고침 · {cardNo(r.card_id)} · {r.type}
                      </small>
                      <p>{r.text}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="note">지금 문구를 아직 원문과 맞춰 보지 않은 카드가 있어요.</p>
              )}
              <button className="btn small primary" onClick={onOpen}>
                이어서 고치기
              </button>
            </div>
          ) : null}
          {d.fixes.length ? (
            <ol className="rfix">
              {d.fixes.map((f, i) => (
                <li key={i}>
                  <small>
                    {when(f.at)} · {cardNo(f.card_id)} · {f.type}
                    {f.origin ? ` · ${f.origin === 'ai' ? 'AI 제안대로' : '직접 고침'}` : ''}
                  </small>
                  <p>
                    <span>고치기 전</span>
                    <del>{f.before}</del>
                  </p>
                  <p>
                    <span>고친 뒤</span>
                    {f.after}
                  </p>
                </li>
              ))}
            </ol>
          ) : d.remaining.length || d.unchecked ? null : (
            <p className="note">원문과 다르다고 나온 문구가 없어 고친 기록이 없어요.</p>
          )}
        </div>
      ) : null}
    </div>
  )
}

/** 내 카드뉴스. 작업 단계와 별개 화면이라 wf 상태는 그대로 두고 돌아간다 */
export default function MyPage({ wf, user, resume, onClose }: { wf: Workflow; user: Profile; resume: boolean; onClose: () => void }) {
  const [list, setList] = useState<MyDocument[] | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    wf.myDocuments().then(setList, (e: Error) => setErr(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reopen = async (id: string) => {
    try {
      await wf.open(id)
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="view mypage">
      <div className="me">
        <Avatar user={user} large />
        <div>
          <h1>내 카드뉴스</h1>
          <p>최근 만든 카드뉴스예요. 펼치면 원문과 맞춰 보며 고친 문구를 볼 수 있어요.</p>
        </div>
      </div>
      {err ? <p className="err">{err}</p> : null}
      {!list ? (
        err ? null : <p className="muted">불러오는 중…</p>
      ) : list.length ? (
        <div className="rlist">
          {list.map((d) => (
            <Row key={d.document_id} d={d} onOpen={() => void reopen(d.document_id)} />
          ))}
        </div>
      ) : (
        <div className="panel">
          <p>아직 만든 카드뉴스가 없어요.</p>
        </div>
      )}
      {wf.mode === 'mock' && list?.length ? <p className="note">시안용 예시 데이터예요.</p> : null}
      <Bar
        info={
          resume ? (
            <>
              진행 중인 작업: <b>{STEP_NAMES[wf.step]}</b> 단계
            </>
          ) : null
        }
      >
        <button
          className="btn primary"
          onClick={() => {
            if (!resume) wf.go(0)
            onClose()
          }}
        >
          {resume ? null : <Icon name="plus" />}
          {resume ? '하던 작업으로 돌아가기' : '새 카드뉴스 만들기'}
        </button>
      </Bar>
    </div>
  )
}
