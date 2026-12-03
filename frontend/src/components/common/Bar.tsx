import type { ReactNode } from 'react'

export default function Bar({ info, children }: { info?: ReactNode; children: ReactNode }) {
  return (
    <div className="wbar">
      <div className="wbar-in">
        <span className="info">{info}</span>
        {children}
      </div>
    </div>
  )
}
