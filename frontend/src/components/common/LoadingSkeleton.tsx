import type { BusyKind } from '../../hooks/useWorkflow'

/**
 * 대기 중 뒤에 깔아 두는 흐린 틀. 결과가 나올 자리를 미리 보여 주는 용도라 정확한 크기는 아니다.
 * 개수는 아는 만큼만 맞춘다: 분석은 그룹 수를 모르니 평균에 가까운 값, 생성은 고른 묶음 수,
 * 검사는 카드 수. 움직임은 팝업에만 두고 여기는 멈춰 있다.
 */
const Bar = ({ w = '100%', h = 12 }: { w?: string; h?: number }) => <i className="sk-bar" style={{ width: w, height: h }} />

function Lines({ n, last = '62%' }: { n: number; last?: string }) {
  return (
    <div className="sk-lines">
      {Array.from({ length: n }, (_, i) => (
        <Bar key={i} w={i === n - 1 ? last : i % 3 === 1 ? '88%' : '96%'} />
      ))}
    </div>
  )
}

function Groups({ count }: { count: number }) {
  return (
    <div className="sk-groups">
      <div className="sk-box sk-pad">
        <Bar w="42%" h={16} />
        <Lines n={11} />
      </div>
      <div className="sk-list">
        <Bar w="55%" h={16} />
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="sk-box sk-pad sk-row">
            <i className="sk-dot" />
            <Lines n={2} last="48%" />
          </div>
        ))}
      </div>
    </div>
  )
}

function Edit({ count }: { count: number }) {
  return (
    <>
      <div className="sk-strip">
        {Array.from({ length: count }, (_, i) => (
          <i key={i} className="sk-box sk-thumb" />
        ))}
      </div>
      <div className="sk-edit">
        <i className="sk-box sk-card" />
        <div className="sk-box sk-pad">
          {[0, 1, 2].map((i) => (
            <div key={i} className="sk-field">
              <Bar w="22%" />
              <i className="sk-input" />
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

// 검사 결과 화면과 같은 배치: 왼쪽 카드 목록, 오른쪽 고른 카드 상세
function Check({ count }: { count: number }) {
  return (
    <div className="sk-cgrid">
      <div className="sk-list">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="sk-box sk-crow">
            <i className="sk-cthumb" />
            <Bar w="58%" />
            <i className="sk-pill" />
          </div>
        ))}
      </div>
      <div className="sk-box sk-pad sk-detail">
        <i className="sk-box sk-dcard" />
        <div>
          <i className="sk-pill" />
          <div className="sk-lines">
            <Bar w="86%" h={18} />
            <Bar w="60%" h={18} />
          </div>
          <Lines n={2} />
          <i className="sk-diff" />
          <i className="sk-diff" />
        </div>
      </div>
    </div>
  )
}

export default function LoadingSkeleton({ kind, count }: { kind: BusyKind; count: number }) {
  return (
    <div className="sk" aria-hidden="true" inert>
      <div className="sk-head">
        <Bar w="38%" h={30} />
        <Bar w="58%" />
      </div>
      {kind === 'analysis' ? <Groups count={count} /> : kind === 'generation' ? <Edit count={count} /> : <Check count={count} />}
    </div>
  )
}
