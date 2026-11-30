import { useState } from 'react'
import Head from '../components/common/Head'
import { sourceLabel } from '../components/card/util'
import type { Workflow } from '../hooks/useWorkflow'

export default function InputView({ wf }: { wf: Workflow }) {
  const [url, setUrl] = useState(wf.document?.source.source_url ?? '')
  const [text, setText] = useState('')
  const [sourceName, setSourceName] = useState(wf.document?.source.source_name ?? '')
  const [picked, setPicked] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [title, setTitle] = useState<string | null>(null)
  const [fetching, setFetching] = useState(false)
  const [notice, setNotice] = useState('')
  const [fetchErr, setFetchErr] = useState('')
  const mock = wf.mode === 'mock'
  // 본문이 비어 있고 주소가 있으면 버튼이 '본문 가져오기'가 된다 (정책브리핑만, 베타)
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

  const pick = async (key: string) => {
    const s = wf.sources.find((x) => x.key === key)
    if (!s) return
    setPicked(key)
    setUrl(s.url)
    setErr('')
    const body = await wf.pickSource(key)
    if (body) setText(body.text)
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
    if (!t) return setErr('원문 본문을 붙여넣거나, 정책브리핑 기사 주소를 넣어 주세요.')
    const name = sourceName.trim() || sourceLabel({ source_url: u || null })
    await wf.analyze({ text: t, title, source_url: u || null, source_name: name === '원문' ? null : name })
  }

  return (
    <>
      <Head title="어떤 이야기를 전할까요?" lead="기사나 보도자료 본문을 넣으면 원문을 문장 단위로 나눠 근거로 보관해요." />
      <div className="grid">
        <div className="paper">
          <label htmlFor="url">원문 주소</label>
          <div className="row nowrap">
            <input
              type="url"
              id="url"
              placeholder="https://www.korea.kr/news/..."
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setFetchErr('')
              }}
            />
            <button className="primary" id="analyze" onClick={submit} disabled={fetching}>
              {fetching ? '가져오는 중…' : willFetch ? '본문 가져오기' : '불러오기'}
            </button>
          </div>
          {mock ? null : fetchErr ? (
            <p className="error" role="alert">
              {fetchErr}
            </p>
          ) : notice ? (
            <p className="small" role="status">
              {notice}
            </p>
          ) : (
            <p className="muted small">정책브리핑 기사 주소를 넣으면 본문을 자동으로 가져와요. (베타)</p>
          )}
          <label htmlFor="source-name" style={{ marginTop: 12 }}>
            출처 이름 <span className="muted small">비우면 주소에서 추정해요 ({sourceLabel({ source_url: url || null })})</span>
          </label>
          <input type="text" id="source-name" placeholder="예: 대한민국 정책브리핑, 아산시청" value={sourceName} onChange={(e) => setSourceName(e.target.value)} />
          <label htmlFor="text" style={{ marginTop: 12 }}>
            원문 본문
          </label>
          <textarea
            id="text"
            rows={mock ? 4 : 10}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (!e.target.value.trim()) setTitle(null)
            }}
            placeholder="본문을 붙여넣거나, 위에 정책브리핑 주소를 넣고 '본문 가져오기'를 눌러 주세요."
          />
          <p className="error" id="inputerror" role="alert">
            {err || wf.error || ''}
          </p>
          {wf.sources.length ? (
            <>
              <h3 className="sub">최근 정책브리핑</h3>
              <div className="srclist">
                {wf.sources.map((s) => (
                  <button key={s.key} className={`srcrow ${picked === s.key ? 'on' : ''}`} onClick={() => pick(s.key)}>
                    <b>{s.title}</b>
                    <small>
                      {s.date} · 대한민국 정책브리핑 · 문장 {s.sentence_count}개
                    </small>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
        <aside>
          <h2>
            원문은 남기고,
            <br />
            전할 내용만 고릅니다.
          </h2>
          <p className="muted">카드를 고쳐도 근거 문장은 사라지지 않아요. 문구가 바뀌면 검사 상태도 함께 바뀝니다.</p>
          <p className="muted small">본문 텍스트는 공공누리 제1유형(출처 표시) 조건에 따라 쓰고, 모든 카드에 출처를 표기해요.</p>
          {wf.fallback ? <p className="muted small">백엔드에 연결하지 못해 샘플 데이터로 동작 중이에요.</p> : null}
        </aside>
      </div>
    </>
  )
}
