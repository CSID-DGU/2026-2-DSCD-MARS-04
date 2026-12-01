import { useState } from 'react'
import Bar from '../components/common/Bar'
import Head from '../components/common/Head'
import Icon from '../components/common/Icon'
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

  const label = fetching ? '가져오는 중…' : willFetch ? '본문 가져오기' : '이 글로 시작하기'

  return (
    <div className="view">
      <Head title="카드로 만들 글을 넣어 주세요" lead="보도자료나 공지문 본문을 붙여넣으면 문장마다 번호를 붙여 둬요. 카드에 들어가는 문장은 모두 이 번호로 원문과 이어져요." />
      <div className="input-grid">
        <div>
          <label className="field" htmlFor="url">
            <span>
              원문 주소 <small>정책브리핑 기사는 주소만 넣어도 본문을 가져와요 (베타)</small>
            </span>
            <div className="inrow">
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
              글 출처 <small>비우면 주소에서 추정해요 ({sourceLabel({ source_url: url || null })})</small>
            </span>
            <input type="text" id="source-name" placeholder="예: 대한민국 정책브리핑, 아산시청" value={sourceName} onChange={(e) => setSourceName(e.target.value)} />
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
              placeholder="본문을 붙여넣거나, 위에 정책브리핑 주소를 넣고 '본문 가져오기'를 눌러 주세요."
            />
            <small>{text.length.toLocaleString()}자</small>
          </label>
          <p className="err" id="inputerror" role="alert">
            {err || wf.error || ''}
          </p>
        </div>
        <div>
          {wf.sources.length ? (
            <>
              <p className="side-title">최근 정책브리핑에서 고르기</p>
              <div className="wsrclist">
                {wf.sources.map((s) => (
                  <button key={s.key} className={`wsrcrow ${picked === s.key ? 'on' : ''}`} onClick={() => pick(s.key)}>
                    <b>{s.title}</b>
                    <small>
                      {s.date} · 대한민국 정책브리핑 · 문장 {s.sentence_count}개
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
    </div>
  )
}
