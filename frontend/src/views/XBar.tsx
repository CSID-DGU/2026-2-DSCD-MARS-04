import Bar from '../components/common/Bar'
import Icon from '../components/common/Icon'
import { STEP_NAMES, type Workflow } from '../hooks/useWorkflow'

export default function XBar({ wf, onBack }: { wf: Workflow; onBack: () => void }) {
  if (!wf.document)
    return (
      <Bar>
        <button className="btn primary" onClick={onBack}>
          <Icon name="plus" />새 카드뉴스 만들기
        </button>
      </Bar>
    )
  return (
    <Bar
      info={
        <>
          진행 중인 작업: <b>{STEP_NAMES[wf.step]}</b> 단계
        </>
      }
    >
      <button className="btn primary" onClick={onBack}>
        하던 작업으로 돌아가기
        <Icon name="right" />
      </button>
    </Bar>
  )
}
