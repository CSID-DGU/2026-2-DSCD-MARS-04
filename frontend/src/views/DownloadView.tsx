import { useEffect, useRef, useState } from 'react'
import CardFrame from '../components/card/CardFrame'
import { sourceLabel } from '../components/card/util'
import Bar from '../components/common/Bar'
import Icon from '../components/common/Icon'
import { LoadPanel, WAIT } from '../components/common/Loading'
import type { Workflow } from '../hooks/useWorkflow'
import { blobToDataUrl, cardToPngBlob, saveBlob } from '../lib/export'

// 서버와 같은 인스타그램 캐러셀 한도
const IG_MAX = 20

export default function DownloadView({ wf }: { wf: Workflow }) {
  const n = wf.cards.length
  const un = wf.cards.filter((c) => c.sids.length && c.status !== 'ok').length
  const [msg, setMsg] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const key = wf.document!.document_id
  const sourceName = sourceLabel(wf.document!.source)
  const mid = (n - 1) / 2
  const src = wf.document!.source
  const caption = [src.title ?? wf.cards[0]?.title ?? '', `출처: ${sourceName}${src.source_url ? `\n${src.source_url}` : ''}`].filter(Boolean).join('\n\n')
  const blocked = n > IG_MAX ? `인스타그램에는 카드 ${IG_MAX}장까지 올릴 수 있어요.` : ''
  const [ig, setIg] = useState<'loading' | 'off' | 'ready' | 'confirm' | 'sending' | 'done'>('loading')
  const [igMsg, setIgMsg] = useState('')

  useEffect(() => {
    wf.instagramReady()
      .then((on) => setIg(on ? 'ready' : 'off'))
      .catch(() => setIg('off'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wf.mode])

  const toast = (t: string, keep = false) => {
    setMsg(t)
    window.clearTimeout(timer.current)
    if (!keep) timer.current = window.setTimeout(() => setMsg(''), 2600)
  }
  const png = async (i: number) => {
    const c = wf.cards[i]
    const blob = await cardToPngBlob(c, i, n, sourceName)
    saveBlob(blob, `CardSync-${key}-${String(i + 1).padStart(2, '0')}-v${c.version}.png`)
  }
  const one = async (i: number) => {
    try {
      await png(i)
      toast(`카드 ${i + 1}을 저장했어요`)
    } catch {
      toast('이미지를 만들지 못했어요. 다시 시도해 주세요.')
    }
  }
  const all = async () => {
    for (let i = 0; i < n; i++) {
      toast(`${i + 1}/${n}장 저장 중…`, true)
      try {
        await png(i)
      } catch {
        toast(`카드 ${i + 1} 저장에 실패했어요.`)
        return
      }
      await new Promise((r) => setTimeout(r, 250))
    }
    toast(`카드 ${n}장을 저장했어요`)
  }
  const report = async () => {
    try {
      const rec = await wf.record()
      saveBlob(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }), `CardSync-${key}-record.json`)
      toast('출처 기록을 저장했어요')
    } catch (e) {
      toast(e instanceof Error ? e.message : '기록을 만들지 못했어요.')
    }
  }

  const publish = async () => {
    setIg('sending')
    setIgMsg('')
    try {
      const images = []
      for (let i = 0; i < n; i++) images.push(await blobToDataUrl(await cardToPngBlob(wf.cards[i], i, n, sourceName)))
      const res = await wf.publishInstagram(images, caption)
      if (res.status === 'not_connected') return setIg('off')
      setIgMsg(res.status === 'demo' ? '예시 모드라 실제로 올리지 않았어요.' : '인스타그램에 올렸어요.')
      setIg('done')
    } catch (e) {
      setIgMsg(e instanceof Error ? e.message : '올리지 못했어요. 다시 시도해 주세요.')
      setIg('ready')
    }
  }

  return (
    <div className="view">
      <div className="save">
        <h1>{un ? '저장하거나 올릴 수 있어요' : '다 됐어요. 바로 올려도 돼요'}</h1>
        <p className="sub">카드 {n}장 모두 문장마다 원문 출처가 달려 있어요.</p>
        {un ? (
          <span className="warnline">
            <Icon name="alert" />
            {un}장은 아직 원문과 다르거나 맞춰 보지 않았어요. 저장하거나 올려도 문제가 고쳐지지는 않아요.
          </span>
        ) : null}
        <div className="thumbs" style={{ ['--n' as string]: n }}>
          {wf.cards.map((c, i) => (
            <button
              key={c.card_id}
              title={`카드 ${i + 1}만 저장`}
              aria-label={`카드 ${i + 1}만 PNG로 저장`}
              style={{ ['--r' as string]: `${(i - mid) * 5}deg`, ['--y' as string]: `${Math.abs(i - mid) * 6}px` }}
              onClick={() => one(i)}
            >
              <CardFrame card={c} index={i} total={n} width={108} />
            </button>
          ))}
        </div>
        <div className="dl">
          <button className="primary" onClick={all}>
            <Icon name="image" />
            <div>
              <b>카드 {n}장 이미지로 받기</b>
              <span>인스타그램 비율(4:5) PNG</span>
            </div>
          </button>
          <button onClick={report}>
            <Icon name="file" />
            <div>
              <b>출처 기록 받기</b>
              <span>카드마다 어떤 문장에서 왔는지 정리한 파일</span>
            </div>
          </button>
        </div>
        <p className="hint">카드를 하나만 받으려면 위에 펼쳐진 카드를 눌러 주세요.</p>
        {ig !== 'loading' ? (
          <section className="igpost" data-state={ig} aria-labelledby="ig-title">
            {wf.cards[0] ? (
              <div className="igfeed" aria-hidden="true">
                <div className="igshot">
                  <CardFrame card={wf.cards[0]} index={0} total={n} width={124} />
                  {ig === 'done' ? (
                    <span className="igdone">
                      <Icon name="check" />
                    </span>
                  ) : null}
                </div>
                {n > 1 ? (
                  <div className="dots">
                    {Array.from({ length: Math.min(n, 5) }, (_, i) => (
                      <i key={i} className={i ? '' : 'on'} />
                    ))}
                  </div>
                ) : null}
                <p className="igcap">{caption}</p>
              </div>
            ) : null}
            <div className="igact">
              <h2 id="ig-title">
                <Icon name="instagram" className="ico igmark" />
                인스타그램에 올리기
              </h2>
              {ig === 'off' ? (
                <p className="sub igoff">
                  <Icon name="unlink" />인스타그램 계정을 연결하면 바로 올릴 수 있어요.</p>
              ) : ig === 'confirm' || ig === 'sending' ? (
                <div className="igconfirm">
                  <p>
                    카드 <b>{n}장</b>이 아래 캡션과 함께 올라가요. 올린 뒤에는 인스타그램에서 지워야 해요.
                  </p>
                  <pre>{caption}</pre>
                  <div className="igbtns">
                    <button className="btn" disabled={ig === 'sending'} onClick={() => setIg('ready')}>
                      취소
                    </button>
                    <button className="btn primary igsend" disabled={ig === 'sending'} onClick={publish}>
                      <Icon name="send" />
                      {ig === 'sending' ? '올리는 중…' : `카드 ${n}장 올리기`}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {blocked ? (
                    <span className="warnline">
                      <Icon name="alert" />
                      {blocked}
                    </span>
                  ) : null}
                  {ig === 'done' ? (
                    <p className="sub">{igMsg}</p>
                  ) : (
                    <>
                      <button className="btn primary" disabled={Boolean(blocked)} onClick={() => setIg('confirm')}>
                        <Icon name="send" />
                        인스타그램에 올리기
                      </button>
                      {igMsg ? <p className="sub">{igMsg}</p> : null}
                    </>
                  )}
                </>
              )}
            </div>
          </section>
        ) : null}
      </div>
      <div className={`wtoast ${msg ? 'on' : ''}`} role="status">
        {msg}
      </div>
      <Bar>
        <button className="btn" onClick={() => wf.go(4)}>
          <Icon name="left" />
          미리보기
        </button>
        <button
          className="btn"
          onClick={() => {
            if (window.confirm('지금 작업을 끝내고 새 글로 시작할까요? 필요한 파일은 먼저 저장해 주세요.')) wf.reset()
          }}
        >
          <Icon name="plus" />새 글로 만들기
        </button>
      </Bar>
      {ig === 'sending' ? <LoadPanel {...WAIT.publish} /> : null}
    </div>
  )
}
