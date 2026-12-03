import { useRef, useState } from 'react'
import CardFrame from '../components/card/CardFrame'
import { sourceLabel } from '../components/card/util'
import Bar from '../components/common/Bar'
import Icon from '../components/common/Icon'
import type { Workflow } from '../hooks/useWorkflow'
import { cardToPngBlob, saveBlob } from '../lib/export'

export default function DownloadView({ wf }: { wf: Workflow }) {
  const n = wf.cards.length
  const un = wf.cards.filter((c) => c.sids.length && c.status !== 'ok').length
  const [msg, setMsg] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const key = wf.document!.document_id
  const sourceName = sourceLabel(wf.document!.source)
  const mid = (n - 1) / 2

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

  return (
    <div className="view">
      <div className="save">
        <h1>{un ? '저장할 수 있어요' : '다 됐어요. 바로 올려도 돼요'}</h1>
        <p className="sub">카드 {n}장 모두 문장마다 원문 출처가 달려 있어요.</p>
        {un ? (
          <span className="warnline">
            <Icon name="alert" />
            {un}장은 아직 원문과 다르거나 맞춰 보지 않았어요. 저장해도 문제가 고쳐지지는 않아요.
          </span>
        ) : null}
        <div className="thumbs">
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
    </div>
  )
}
