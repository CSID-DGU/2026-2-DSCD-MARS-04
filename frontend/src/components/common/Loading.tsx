import { useEffect, useState, type ReactNode } from 'react'
import type { BusyKind } from '../../hooks/useWorkflow'
import GenPreview from './GenPreview'
import Mascot, { type MascotState } from './Mascot'
import LoadingSkeleton from './LoadingSkeleton'

/**
 * 작업 대기 화면. 서버 진행 상황과 상관없이 시간 기준으로 일정하게 진행한다.
 * expected 는 11-05 실측(분석 30초, 생성 18초, 검사 24초)에 여유를 둔 값.
 * expected 까지 90%로 일정하게 가고, 넘으면 99%를 향해 점점 느리게 계속 간다(끝까지 멈추지 않음).
 * 진행 표시는 팝업으로 띄우고, 뒤에는 결과가 나올 자리를 흐린 틀(LoadingSkeleton)로 깐다.
 * count 는 틀에 그릴 개수(그룹·카드 수)다.
 */
const LOAD: Record<BusyKind, { title: string; steps: string[]; expected: number }> = {
  analysis: { title: '원문을 불러와 정보 묶음을 나누고 있어요.', steps: ['원문 불러오기', '문장 나누기', '정보 묶음 정리', '요약 확인'], expected: 35 },
  generation: { title: '선택한 정보로 카드뉴스를 만들고 있어요.', steps: ['카피 작성 · 렌더 스펙', '레이아웃 적용', '사진 찾기', '카드 정리'], expected: 25 },
  check: { title: '카드 문구와 근거 원문을 대조하고 있어요.', steps: ['문장별 근거 연결', '조건·수치·서술어 대조', '필수 정보 확인', '판정 정리'], expected: 30 },
}

const TICK_MS = 200

function progressAt(elapsed: number, expected: number): number {
  if (elapsed <= expected) return (elapsed / expected) * 0.9
  return 0.9 + 0.09 * (1 - Math.exp(-(elapsed - expected) / expected))
}

type Panel = { title: string; steps: string[]; expected: number; hint?: string; mascot?: MascotState }

// 서버 작업 외의 기다림(본문 가져오기·인스타그램 올리기)에도 같은 팝업을 쓴다
export const WAIT = {
  extract: { title: '기사 주소에서 본문을 가져오고 있어요.', steps: ['주소 열기', '본문 찾기', '제목·출처 정리'], expected: 10, hint: '사이트가 느리면 조금 더 걸려요.' },
  publish: { title: '인스타그램에 카드뉴스를 올리고 있어요.', steps: ['카드 이미지 만들기', '이미지 올리기', '게시물 만들기', '게시하기'], expected: 45, hint: '창을 닫지 말고 기다려 주세요.', mascot: 'carry' },
} satisfies Record<string, Panel>

export function LoadPanel({ title, steps, expected, hint, mascot = 'look', top }: Panel & { top?: ReactNode }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const started = performance.now()
    const t = setInterval(() => setElapsed((performance.now() - started) / 1000), TICK_MS)
    return () => clearInterval(t)
  }, [title])

  const p = progressAt(elapsed, expected)
  // 단계 표시도 같은 진행률로 고르게 넘어간다. 마지막 단계는 끝날 때까지 '진행 중'
  const k = Math.min(steps.length - 1, Math.floor((p / 0.9) * steps.length))
  const sec = Math.floor(elapsed)
  const low = expected >= 20 ? expected - 10 : Math.round(expected / 2)

  return (
    <>
      <div className="busy-backdrop" aria-hidden="true" />
      <div className="busy busy-panel" role="status" aria-live="polite" aria-busy="true">
        <div className="load-stage" aria-hidden="true">
          {top ?? <Mascot state={mascot} />}
        </div>
        <div className="load-body">
          <h2 className="load-title">{title}</h2>
          <ol className="load-steps">
            {steps.map((s, i) => (
              <li key={s} className={i < k ? 'load-complete' : i === k ? 'now' : ''}>
                {s}
              </li>
            ))}
          </ol>
          <div className="load-meter">
            <div className="load-bar" aria-hidden="true">
              <i style={{ width: `${(p * 100).toFixed(1)}%` }} />
            </div>
            <p className="load-time">
              {sec}초 지남 · 보통 {low}~{expected}초 걸려요
              {elapsed > expected ? ' · 조금 더 걸리고 있어요' : ''}
            </p>
            {hint ? <p className="load-hint">{hint}</p> : null}
          </div>
        </div>
      </div>
    </>
  )
}

export default function Loading({ kind, count, topics }: { kind: BusyKind; count: number; stage?: string | null; topics?: string[] }) {
  // 아래쪽 버튼을 눌러 시작하면 스크롤이 내려가 있어 틀의 중간부터 보인다. 맨 위로 올린다
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  return (
    <div className="busy-wrap">
      <LoadingSkeleton kind={kind} count={count} />
      <LoadPanel
        key={kind}
        {...LOAD[kind]}
        hint={kind === 'check' ? undefined : kind === 'analysis' ? '원문이 길수록 시간이 더 걸려요.' : '원문이 길고 고른 이야기가 많을수록 시간이 더 걸려요.'}
        top={kind === 'generation' && topics?.length ? <GenPreview topics={topics} /> : undefined}
      />
    </div>
  )
}
