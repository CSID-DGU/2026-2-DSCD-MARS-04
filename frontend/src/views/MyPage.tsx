import { useEffect, useState } from 'react'
import type { UserStats } from '../api'
import Bar from '../components/common/Bar'
import Icon from '../components/common/Icon'
import { Avatar, type Profile } from '../components/common/ProfileMenu'
import { STEP_NAMES, type Workflow } from '../hooks/useWorkflow'

const day = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? '오늘' : `${d.getMonth() + 1}.${d.getDate()}`
}

/** 내 검증 기록. 작업 단계와 별개 화면이라 wf 상태는 그대로 두고 돌아간다 */
export default function MyPage({ wf, user, resume, onClose }: { wf: Workflow; user: Profile; resume: boolean; onClose: () => void }) {
  const [stats, setStats] = useState<UserStats | null>(null)
  const [err, setErr] = useState('')
  const [per, setPer] = useState<'week' | 'all'>('week')

  useEffect(() => {
    wf.stats().then(setStats, (e: Error) => setErr(e.message))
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

  const m = stats?.[per]
  const pl = per === 'week' ? '이번 주' : '전체'
  const tm = m ? Math.max(1, ...m.types.map((t) => t[1])) : 1
  const ai = m && m.ai + m.manual ? Math.round((m.ai / (m.ai + m.manual)) * 100) : 0

  return (
    <div className="view mypage">
      <div className="me">
        <Avatar user={user} large />
        <div>
          <h1>{user.name}님의 검증 기록</h1>
          <p>CardSync가 검사한 문구 중 원문과 다르다고 나온 문구와, 그중 고쳐서 맞춘 문구를 모았어요.</p>
        </div>
        <div className="seg" role="group" aria-label="기간">
          {(['week', 'all'] as const).map((p) => (
            <button key={p} className={per === p ? 'on' : ''} aria-pressed={per === p} onClick={() => setPer(p)}>
              {p === 'week' ? '이번 주' : '전체'}
            </button>
          ))}
        </div>
      </div>
      {err ? <p className="err">{err}</p> : null}
      {!m ? (
        err ? null : <p className="muted">불러오는 중…</p>
      ) : (
        <>
          <div className="kpis">
            {[
              ['만든 카드뉴스', `${m.docs}개`, pl],
              ['만든 카드', `${m.cards}장`, pl],
              ['다르다고 나온 문구', `${m.diff}개`, `검사한 문구 ${m.checked}개 중`],
              ['고쳐서 맞춘 비율', m.diff ? `${Math.round((m.fixed / m.diff) * 100)}%` : '–', `${m.diff}개 중 ${m.fixed}개`],
            ].map(([s, b, x], i) => (
              <div key={s} className={`kpi${i === 3 ? ' hl' : ''}`}>
                <span>{s}</span>
                <b>{b}</b>
                <small>{x}</small>
              </div>
            ))}
          </div>
          <div className="xgrid">
            <div>
              <div className="panel">
                <div className="sub-h">
                  <h2>문구 검사 결과</h2>
                  <small>
                    {pl} · 카드 {m.cards}장
                  </small>
                </div>
                <div className="funnel">
                  <div>
                    <b>{m.checked}</b>
                    <span>검사한 문구</span>
                  </div>
                  <span className="ar">
                    <Icon name="right" />
                  </span>
                  <div>
                    <b>{m.diff}</b>
                    <span>원문과 다르다고 나온 문구</span>
                  </div>
                  <span className="ar">
                    <Icon name="right" />
                  </span>
                  <div className="ok">
                    <b>{m.fixed}</b>
                    <span>고쳐서 맞춘 문구</span>
                  </div>
                </div>
              </div>
              <div className="panel">
                <div className="sub-h">
                  <h2>원문과 달랐던 이유</h2>
                  <small>다르다고 나온 문구 기준</small>
                </div>
                {m.types.map(([t, n]) => (
                  <div key={t} className={`hbar${n === tm ? ' top' : ''}`} title={`${t} ${n}개 (${Math.round((n / m.diff) * 100)}%)`}>
                    <span>{t}</span>
                    <span>
                      <i style={{ width: `${(n / tm) * 100}%` }} />
                    </span>
                    <b>{n}개</b>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="panel">
                <div className="sub-h">
                  <h2>어떻게 고쳤나</h2>
                  <small>고쳐서 맞춘 문구 기준</small>
                </div>
                <div className="legend">
                  <span>
                    <i className="c-ai" />
                    AI 제안대로
                  </span>
                  <span>
                    <i className="c-man" />
                    직접 고침
                  </span>
                </div>
                <div className="stack" role="img" aria-label={`AI 제안대로 ${m.ai}개, 직접 고침 ${m.manual}개`}>
                  {m.ai + m.manual ? (
                    <>
                      <i className="c-ai" style={{ width: `${ai}%` }} title={`AI 제안대로 ${m.ai}개 (${ai}%)`} />
                      <i className="c-man" style={{ width: `${100 - ai}%` }} title={`직접 고침 ${m.manual}개 (${100 - ai}%)`} />
                    </>
                  ) : null}
                </div>
                <div className="legend split">
                  <span>
                    AI 제안대로 <b>{m.ai}개</b>
                  </span>
                  <span>
                    직접 고침 <b>{m.manual}개</b>
                  </span>
                </div>
                <p className="note">고칠 때 방식(AI 제안/직접)을 함께 저장해 셉니다.</p>
              </div>
              <div className="panel">
                <div className="sub-h">
                  <h2>최근 만든 카드뉴스</h2>
                </div>
                <div className="rlist">
                  {stats.recent.map((r) => (
                    <div key={r.document_id} className="rrow">
                      <div>
                        <b>{r.title}</b>
                        <small>
                          {day(r.created_at)} · 카드 {r.card_count}장
                        </small>
                      </div>
                      <span className={`wpill ${r.unverified ? 'warn' : 'ok'}`}>
                        <Icon name={r.unverified ? 'alert' : 'check'} />
                        {r.unverified ? `${r.unverified}건 확인 필요` : '모두 원문과 같아요'}
                      </span>
                      <button className="btn small" onClick={() => void reopen(r.document_id)}>
                        다시 열기
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <p className="note">
            {wf.mode === 'mock' ? '시안용 예시 데이터예요. ' : ''}카드 버전마다 남는 검사 기록으로 셉니다. 이전 버전 검사가 '다름'이고 최신 버전이 '일치'면 고쳐서 맞춘 문구로 세요.
          </p>
        </>
      )}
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
