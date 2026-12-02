import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, SOURCE_TYPES, type CheckTime, type FeedList, type MaterialList, type SourceType } from '../api'
import Head from '../components/common/Head'
import Icon from '../components/common/Icon'
import { collectedLabel } from '../data/materials'
import type { Workflow } from '../hooks/useWorkflow'
import XBar from './XBar'

const TIMES: [CheckTime, string][] = [
  ['both', '매일 06:00 · 18:00 무렵'],
  ['am', '매일 06:00 무렵'],
  ['pm', '매일 18:00 무렵'],
]

export default function MaterialsView({ wf, keyword, setKeyword, onBack }: { wf: Workflow; keyword: string | null; setKeyword: (k: string | null) => void; onBack: () => void }) {
  const [type, setType] = useState<SourceType | null>(null)
  const [list, setList] = useState<MaterialList | null>(null)
  const [feeds, setFeeds] = useState<FeedList | null>(null)
  const [loadErr, setLoadErr] = useState('')
  const [form, setForm] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [time, setTime] = useState<CheckTime>('both')
  const [formErr, setFormErr] = useState('')
  const [done, setDone] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    wf.materials({ type: keyword ? undefined : (type ?? undefined), keyword: keyword ?? undefined })
      .then((l) => alive && setList(l))
      .catch((e: Error) => alive && setLoadErr(e.message))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, keyword])

  useEffect(() => {
    wf.feeds()
      .then(setFeeds)
      .catch(() => setFeeds(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (form) nameRef.current?.focus()
  }, [form])

  const toggleForm = (on: boolean) => {
    setForm(on)
    setFormErr('')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    const u = url.trim()
    const err = !n ? '출처 이름을 적어 주세요.' : !/^https?:\/\/\S+\.\S+/i.test(u) ? '주소는 http:// 또는 https://로 시작해야 해요.' : ''
    setFormErr(err)
    if (err) return
    try {
      const feed = await wf.addFeed({ name: n, url: u, check_time: time })
      setFeeds((f) => (f ? { ...f, mine: [...f.mine, feed] } : f))
      setName('')
      setUrl('')
      toggleForm(false)
      setDone('출처를 등록했어요. 다음 수집부터 반영돼요.')
    } catch (error) {
      setFormErr(error instanceof ApiError ? error.message : '출처를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
  }

  const sources = feeds ? [...feeds.builtin, ...feeds.mine.map((f) => ({ name: f.name, kind: f.kind }))] : []
  const pickType = (t: SourceType | null) => {
    setType(t)
    setKeyword(null)
  }

  return (
    <div className="view">
      <Head title="오늘의 소재" lead="보도자료·공고문·안내문·공지문·뉴스를 하루 두 번 자동으로 모아 둬요. 마음에 드는 글을 고르면 원문이 들어간 채로 카드 만들기가 시작돼요." />
      <div className="collect">
        <span className="live">자동 수집 켜짐</span>
        <span>
          매일 06:00 · 18:00 무렵 · 출처 <b>{sources.length}</b>곳
        </span>
        {list ? (
          <span>
            · 오늘 새 글 {list.today_count}건 · 이번 주 {list.week_count}건
          </span>
        ) : null}
        <button className="btn small" id="srcAdd" aria-expanded={form} aria-controls="srcForm" onClick={() => toggleForm(!form)}>
          <Icon name="plus" />내 출처 등록
        </button>
      </div>
      <form className="panel srcform" id="srcForm" hidden={!form} noValidate onSubmit={submit}>
        <div className="sfgrid">
          <label className="field">
            <span>출처 이름</span>
            <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 우리 학교 학사 공지" />
          </label>
          <label className="field">
            <span>RSS·게시판 주소</span>
            <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" />
          </label>
          <label className="field">
            <span>확인 시각</span>
            <select value={time} onChange={(e) => setTime(e.target.value as CheckTime)}>
              {TIMES.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="sferr" role="alert">
          {formErr}
        </p>
        <div className="sfbtn">
          <button type="button" className="btn small" onClick={() => toggleForm(false)}>
            취소
          </button>
          <button className="btn small primary">등록하기</button>
        </div>
      </form>
      {done ? (
        <p className="note sfdone" role="status">
          {done}
        </p>
      ) : null}
      {sources.length ? (
        <div className="srcs">
          <span className="lb">수집 중인 출처</span>
          {sources.map((c) => (
            <span key={c.name} className="sitem">
              <b>{c.name}</b> {c.kind} · <em>켜짐</em>
            </span>
          ))}
        </div>
      ) : null}
      <div className="chips">
        {[null, ...SOURCE_TYPES].map((t) => (
          <button key={t ?? '전체'} className={`chip ${type === t && !keyword ? 'on' : ''}`} onClick={() => pickType(t)}>
            {t ?? '전체'}
          </button>
        ))}
        {keyword ? (
          <button className="chip on" onClick={() => pickType(null)}>
            #{keyword} ✕
          </button>
        ) : null}
      </div>
      <div className="alist">
        {loadErr ? (
          <p className="empty">{loadErr}</p>
        ) : !list ? (
          <p className="empty">불러오는 중…</p>
        ) : list.items.length ? (
          list.items.map((a) => {
            const news = a.source_type === '뉴스'
            const fresh = collectedLabel(a.collected_at).startsWith('오늘')
            return (
              <div key={a.id} className={`arow ${fresh ? 'new' : ''}`}>
                <div>
                  <div className="meta">
                    {fresh ? <span className="pill nw">새 글</span> : null}
                    <span className="pill cat">{a.source_type}</span>
                    <span>
                      {a.org} · {collectedLabel(a.collected_at)} 수집
                    </span>
                  </div>
                  <h3>{a.title}</h3>
                  <div className="kw">
                    {a.keywords.map((k) => (
                      <em key={k}>#{k}</em>
                    ))}
                  </div>
                  <p className="lic-n">이용 조건 · {a.license}</p>
                  {news ? <p className="lic-n">기사 본문은 언론사 저작권이라 링크만 보여 줘요</p> : null}
                </div>
                {news ? (
                  <a className="btn" href={a.url} target="_blank" rel="noreferrer">
                    <Icon name="right" />
                    원문 링크 열기
                  </a>
                ) : (
                  <button className={`btn ${a.body ? 'primary' : ''}`} onClick={() => {
                      wf.startFrom(a)
                      onBack()
                    }}>
                    <Icon name="pick" />이 글로 만들기
                  </button>
                )}
              </div>
            )
          })
        ) : (
          <p className="empty">이 조건의 글이 아직 없어요.</p>
        )}
      </div>
      <p className="note">
        {wf.mode === 'mock' ? '예시 데이터예요. ' : ''}모은 글은 제목·본문·종류·키워드만 저장하고(뉴스는 제목과 링크만), 카드에는 기존처럼 출처가 들어가요. 예약 실행이라 수집이 몇 분 늦을 수 있어요.
      </p>
      <XBar wf={wf} onBack={onBack} />
    </div>
  )
}
