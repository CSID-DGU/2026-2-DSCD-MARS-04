import { useId } from 'react'

export type MascotState = 'look' | 'carry' | 'happy' | 'puzzled'

export default function Mascot({ state, className = 'mascot' }: { state: MascotState; className?: string }) {
  const clip = useId()
  return (
    <svg className={className} data-s={state} viewBox="0 -14 100 124" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <rect x="20" y="44" width="60" height="56" rx="20" />
        </clipPath>
      </defs>
      <ellipse cx="50" cy="104" rx="25" ry="4" fill="#0a1428" opacity=".12" />
      <g className="m-all" stroke="#171b23" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <g className="m-arms" stroke="none" fill="#fff">
          <ellipse className="m-body" cx="17" cy="82" rx="5.5" ry="7" transform="rotate(20 17 82)" />
          <ellipse className="m-body" cx="83" cy="82" rx="5.5" ry="7" transform="rotate(-20 83 82)" />
        </g>
        <g className="m-arms-up" stroke="none" fill="#fff">
          <ellipse className="m-body" cx="24" cy="40" rx="5.5" ry="7" transform="rotate(-25 24 40)" />
          <ellipse className="m-body" cx="76" cy="40" rx="5.5" ry="7" transform="rotate(25 76 40)" />
        </g>
        <rect className="m-body" x="20" y="44" width="60" height="56" rx="20" fill="#fff" stroke="none" />
        <g clipPath={`url(#${clip})`} stroke="none">
          <rect x="20" y="44" width="60" height="17" fill="#0866d9" />
        </g>
        <g className="m-eyes" stroke="none" fill="#171b23">
          <ellipse cx="41" cy="75" rx="3.4" ry="4.4" />
          <ellipse cx="59" cy="75" rx="3.4" ry="4.4" />
        </g>
        <g className="m-happy" fill="none">
          <path d="M37 77 Q41 71 45 77" />
          <path d="M55 77 Q59 71 63 77" />
        </g>
        <g className="m-paper">
          <rect className="m-body" x="27" y="10" width="46" height="26" rx="5" fill="#fff" stroke="none" />
          <line x1="33" y1="19" x2="65" y2="19" stroke="#ffd59e" strokeWidth="5" />
          <line x1="33" y1="28" x2="56" y2="28" stroke="#cfd6df" strokeWidth="3" />
        </g>
        <g className="m-glass">
          <path d="M86 75 L84 81" />
          <circle cx="90" cy="67" r="8" fill="rgba(127,182,255,.4)" />
        </g>
        <g className="m-spark" stroke="none" fill="#ffb648">
          <path d="M8 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
          <path d="M90 14 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" />
        </g>
        <text className="m-q" x="80" y="40" fontSize="28" fontWeight="800" fill="#d08a1b" stroke="none" fontFamily="'Pretendard Variable',Pretendard,sans-serif">
          ?
        </text>
      </g>
    </svg>
  )
}
