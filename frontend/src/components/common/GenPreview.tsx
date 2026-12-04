import { useEffect, useState } from 'react'
import Mascot from './Mascot'

const TYPE_MS = 70
const PAUSE = 18

/** 카드 생성 대기 중: 고른 이야기 제목을 작은 카드에 한 글자씩 써 보인다(실제 카드 문구는 생성이 끝나야 나온다) */
export default function GenPreview({ topics }: { topics: string[] }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setTick((x) => x + 1), TYPE_MS)
    return () => clearInterval(t)
  }, [])

  // 이야기마다 (글자 수 + 쉬는 시간)만큼 틱을 쓴다
  const spans = topics.map((t) => t.length + PAUSE)
  let rest = tick % spans.reduce((a, b) => a + b, 0)
  let k = 0
  while (rest >= spans[k]) rest -= spans[k++]
  const full = topics[k]
  const typed = full.slice(0, rest)
  const done = rest >= full.length

  return (
    <div className="gen-preview" aria-hidden="true">
      <Mascot state={done ? 'happy' : 'carry'} />
      <div className="gen-card">
        <span className="gen-badge">
          이야기 {k + 1} / {topics.length}
        </span>
        <b className={done ? '' : 'typing'}>{typed}</b>
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}
