import { useEffect, useState } from 'react'
import Bar from '../components/common/Bar'
import Head from '../components/common/Head'
import Icon from '../components/common/Icon'
import { LoadPanel, WAIT } from '../components/common/Loading'
import { sourceLabel } from '../components/card/util'
import { collectedLabel } from '../data/materials'
import type { Workflow } from '../hooks/useWorkflow'
import type { Material } from '../api'

export default function InputView({ wf, onMore }: { wf: Workflow; onMore: () => void }) {
  const draft = wf.draft
  const [url, setUrl] = useState(draft?.source_url ?? wf.document?.source.source_url ?? '')
  const [text, setText] = useState(draft?.text ?? '')
  const [sourceName, setSourceName] = useState(draft?.source_name ?? wf.document?.source.source_name ?? '')
  const [picked, setPicked] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [title, setTitle] = useState<string | null>(draft?.title ?? null)
  const [today, setToday] = useState<{ items: Material[]; count: number; last: string | null; feeds: number } | null>(null)
  const [fetching, setFetching] = useState(false)
  const [notice, setNotice] = useState('')
  const [fetchErr, setFetchErr] = useState('')
  const mock = wf.mode === 'mock'

  useEffect(() => {
    let alive = true
    Promise.all([wf.materials(), wf.feeds()])
      .then(([m, f]) => alive && setToday({ items: m.items.filter((x) => x.body).slice(0, 5), count: m.today_count, last: m.last_collected_at, feeds: f.builtin.length + f.mine.length }))
      .catch(() => alive && setToday(null))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // 본문이 비어 있고 주소가 있으면 버튼이 '본문 가져오기'가 된다 (기사 주소, 베타)
  const willFetch = !mock && !text.trim() && !!url.trim()

  const fetchText = async () => {
    setErr('')
    setFetchErr('')
    setNotice('')
    setFetching(true)
    try {
      const got = await wf.extractSource(url.trim())
      setText(got.text)
      setTitle(got.title || null)
      setUrl(got.source_url)
      if (!sourceName.trim()) setSourceName(got.source_name)
      setNotice(`본문 ${got.char_count.toLocaleString()}자를 가져왔어요. 빠지거나 섞인 내용이 없는지 확인한 뒤 '불러오기'를 눌러 주세요.`)
    } catch (e) {
      setFetchErr(e instanceof Error ? e.message : '본문을 가져오지 못했어요. 본문을 직접 붙여 넣어 주세요.')
    } finally {
      setFetching(false)
    }
  }

  const pick = (m: Material) => {
    setPicked(m.id)
    setUrl(m.url)
    setText(m.body ?? '')
    setTitle(m.title)
    setSourceName(m.org)
    setErr('')
  }

  const submit = async () => {
    const u = url.trim()
    const t = text.trim()
    if (mock) {
      if (!u && !t) return setErr('원문 주소를 입력하거나 목록에서 선택해 주세요.')
      const s = wf.sources.find((x) => u === x.url || (u && x.url.includes(u.split('newsId=')[1] ?? '\u0000')))
      if (!s && !t) return setErr('이 주소의 원문을 불러오지 못했어요. 최근 정책브리핑 목록에서 선택해 주세요.')
      const body = s ? await wf.pickSource(s.key) : null
      await wf.analyze(body ?? { text: t, source_url: u || null })
      return
    }
    if (!t && u) return fetchText()
    if (!t) return setErr('원문 본문을 붙여넣거나, 기사 주소를 넣어 주세요.')
    const name = sourceName.trim() || sourceLabel({ source_url: u || null })
    await wf.analyze({ text: t, title, source_url: u || null, source_name: name === '원문' ? null : name })
  }

  const label = fetching ? '가져오는 중…' : willFetch ? '본문 가져오기' : '이 글로 시작하기'

  return (
    <div className="view">
      <Head title="카드로 만들 글을 넣어 주세요" lead="보도자료나 공지문 본문을 붙여넣으면 문장마다 번호를 붙여 둬요. 카드에 들어가는 문장은 모두 이 번호로 원문과 이어져요." />
      <div className="input-grid">
        <div>
          <label className="field" htmlFor="url">
            <span>
              원문 주소 <small>기사 주소만 넣어도 본문을 가져와요</small>
            </span>
            <div className="inrow">
              <input
                type="url"
                id="url"
                placeholder="https://... 기사 주소"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  setFetchErr('')
                }}
              />
              {mock ? null : (
                <button className="btn" onClick={fetchText} disabled={fetching || !url.trim()}>
                  {fetching ? '가져오는 중…' : '본문 가져오기'}
                </button>
              )}
            </div>
            {mock ? null : fetchErr ? (
              <small className="over" role="alert">
                {fetchErr}
              </small>
            ) : notice ? (
              <small role="status">{notice}</small>
            ) : null}
          </label>
          <label className="field" htmlFor="source-name">
            <span>
              글 출처 <small>비우면 주소에서 추정해요</small>
            </span>
            <input type="text" id="source-name" placeholder={url ? sourceLabel({ source_url: url }) : '예: 대한민국 정책브리핑, 아산시청'} value={sourceName} onChange={(e) => setSourceName(e.target.value)} />
          </label>
          <label className="field" htmlFor="text">
            <span>본문</span>
            <textarea
              id="text"
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                if (!e.target.value.trim()) setTitle(null)
              }}
              placeholder="본문을 붙여넣거나, 위에 기사 주소를 넣고 '본문 가져오기'를 눌러 주세요."
            />
            <small>{text.length.toLocaleString()}자</small>
          </label>
          <p className="err" id="inputerror" role="alert">
            {err || wf.error || ''}
          </p>
        </div>
        <div>
          {today?.items.length ? (
            <>
              <div className="srcmore">
                <p className="side-title">오늘 모은 글</p>
                <button onClick={onMore}>
                  전체 보기
                  <Icon name="right" />
                </button>
              </div>
              <p className="autotag">
                자동 수집{today.last ? ` · ${collectedLabel(today.last)}` : ''} · 출처 {today.feeds}곳 · 새 글 {today.count}건
              </p>
              <div className="wsrclist">
                {today.items.map((m) => (
                  <button key={m.id} className={`wsrcrow ${picked === m.id ? 'on' : ''}`} onClick={() => pick(m)}>
                    <b>{m.title}</b>
                    <small>
                      {collectedLabel(m.collected_at)} · {m.org} · {m.source_type}
                    </small>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <p className="lic">정책브리핑 본문은 공공누리 제1유형이라 출처만 밝히면 쓸 수 있어요. 모든 카드에 출처가 들어가요.</p>
          {wf.fallback ? <p className="lic">백엔드에 연결하지 못해 샘플 데이터로 동작 중이에요.</p> : null}
        </div>
      </div>
      <Bar>
        <button className="btn primary" id="analyze" onClick={submit} disabled={fetching || (!text.trim() && !url.trim())}>
          {willFetch ? null : <Icon name="pick" />}
          {label}
          <Icon name="right" />
        </button>
      </Bar>
      {fetching ? <LoadPanel {...WAIT.extract} /> : null}
    </div>
  )
}
