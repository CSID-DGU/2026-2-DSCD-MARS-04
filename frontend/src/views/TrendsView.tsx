import { useEffect, useRef, useState } from 'react'
import type { WeeklyTrend } from '../api'
import Head from '../components/common/Head'
import Icon from '../components/common/Icon'
import { collectedLabel } from '../data/materials'
import type { Workflow } from '../hooks/useWorkflow'
import XBar from './XBar'

const AGES = ['10대', '20대', '30대', '40대', '50대', '60대+']
const NTH = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째']
type Kw = WeeklyTrend['keywords'][number]

// 급상승은 두 주 모두 5건 이상인 키워드만 (시안 v11 기준)
const eligible = (k: Kw) => k.now >= 5 && k.prev >= 5
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`
const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')

/** '2026-10-13' → '10월 셋째' (그 달 달력의 몇째 주) */
function weekLabel(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  const first = (new Date(y, m - 1, 1).getDay() + 6) % 7
  return `${m}월 ${NTH[Math.ceil((day + first) / 7) - 1]}`
}

function Spark({ keyword, weeks, periods }: { keyword: string; weeks: number[]; periods: string[] }) {
  const ref = useRef<SVGSVGElement>(null)
  const [W, setW] = useState(320)
  useEffect(() => {
    const fit = () => setW(ref.current?.clientWidth || 320)
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  const H = 150, L = 8, R = 8, T = 12, B = 24
  const n = weeks.length
  const step = (W - L - R) / Math.max(n - 1, 1)
  const X = (i: number) => L + i * step
  const Y = (v: number) => T + (1 - v / 100) * (H - T - B)
  const pts = weeks.map((v, i) => `${X(i)},${Y(v)}`).join(' ')
  const last = weeks[n - 1]
  return (
    <svg ref={ref} className="xspark" role="img" viewBox={`0 0 ${W} ${H}`} aria-label={`${keyword} 최근 8주 검색 관심도: ${weeks.join(', ')}`}>
      {[0, 50, 100].map((v) => (
        <line key={v} className="gl" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} />
      ))}
      <polygon className="ar" points={`${X(0)},${Y(0)} ${pts} ${X(n - 1)},${Y(0)}`} />
      <polyline className="ln" points={pts} />
      {weeks.map((v, i) => (
        <circle key={i} className="pt" cx={X(i)} cy={Y(v)} r={i === n - 1 ? 4.5 : 3} />
      ))}
      <text x={X(0)} y={H - 6} textAnchor="start">
        {periods[0] ? weekLabel(periods[0]) : ''}
      </text>
      <text x={X(n - 1)} y={H - 6} textAnchor="end">
        이번 주
      </text>
      <text x={X(n - 1) - 8} y={Y(last) + 4} textAnchor="end" className="cur">
        {last}
      </text>
      {weeks.map((v, i) => (
        <rect key={i} className="hit" x={X(i) - step / 2} y={0} width={step} height={H}>
          <title>{`${i === n - 1 ? '이번 주' : `${n - 1 - i}주 전`} · 관심도 ${v}`}</title>
        </rect>
      ))}
    </svg>
  )
}

export default function TrendsView({ wf, onKeyword, onBack }: { wf: Workflow; onKeyword: (k: string) => void; onBack: () => void }) {
  const [trend, setTrend] = useState<WeeklyTrend | null | undefined>(undefined)
  const [err, setErr] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [related, setRelated] = useState<number | null>(null)

  const ranked = (trend?.keywords ?? [])
    .filter(eligible)
    .map((k) => ({ ...k, r: k.now / k.prev }))
    .sort((a, b) => b.r - a.r)
  const top = ranked[0]

  useEffect(() => {
    wf.weeklyTrend()
      .then(setTrend)
      .catch((e: Error) => setErr(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!top) return
    let alive = true
    wf.materials({ keyword: top.keyword })
      .then((l) => alive && setRelated(l.items.length))
      .catch(() => alive && setRelated(null))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [top?.keyword])

  const head = <Head title="이번 주 이슈" lead="모은 글에서 많이 나온 키워드와 지난주보다 늘어난 주제를 보여 줘요. 키워드를 누르면 사람들이 그 주제를 얼마나 검색하는지도 볼 수 있어요." />
  if (!trend)
    return (
      <div className="view">
        {head}
        <p className="empty">{err || (trend === null ? '아직 집계한 결과가 없어요. 예약 실행이 글을 모은 뒤 하루 한 번 계산해요.' : '불러오는 중…')}</p>
        <XBar wf={wf} onBack={onBack} />
      </div>
    )

  const kw = picked ?? top?.keyword ?? trend.keywords[0]?.keyword ?? null
  const search = kw ? trend.search[kw] : undefined
  const hot = ranked.filter((k) => k.r >= 2).length
  const mx = Math.max(1, ...trend.keywords.map((k) => Math.max(k.now, k.prev)))
  const tw = trend.this_week
  const lw = trend.last_week
  const topSearch = top && trend.search[top.keyword]?.weeks
  const kpis: [string, string, string][] = [
    ['이번 주 모은 글', `${tw.count}건`, `지난주 ${lw.count}건`],
    ['새로 뜬 키워드', `${hot}개`, '두 주 모두 5건 이상 · 2배 이상'],
    ['가장 많이 모은 종류', trend.top_type?.type ?? '-', trend.top_type && tw.count ? `${trend.top_type.count}건 · ${Math.round((trend.top_type.count / tw.count) * 100)}%` : ''],
    ['수집 상태', trend.collect_ok ? '정상' : '일부 출처 실패', trend.last_collected_at ? `마지막 수집 ${collectedLabel(trend.last_collected_at)}` : ''],
  ]
  const ages = search?.ages ?? []
  const am = Math.max(1, ...ages.map((v) => Math.abs(v ?? 0)))

  return (
    <div className="view">
      {head}
      <div className="reco">
        {top ? (
          <>
            <div>
              <small>지금 관심이 오르는 주제</small>
              <h2>
                ‘{top.keyword}’ 글이 지난주보다 {top.r.toFixed(1)}배 늘었어요
              </h2>
              <p>
                이번 주 {top.now}건 (지난주 {top.prev}건)
                {topSearch && topSearch[topSearch.length - 1] === Math.max(...topSearch) ? ' · 검색량도 최근 8주 중 가장 많아요' : ''}
              </p>
            </div>
            <button className="btn" onClick={() => onKeyword(top.keyword)}>
              관련 글{related === null ? '' : ` ${related}건`}으로 만들기
              <Icon name="right" />
            </button>
          </>
        ) : (
          <div>
            <small>지금 관심이 오르는 주제</small>
            <h2>아직 급상승 키워드가 없어요</h2>
            <p>지난주와 이번 주 모두 5건 이상 나온 키워드가 생기면 보여 줘요.</p>
          </div>
        )}
      </div>
      <div className="kpis">
        {kpis.map(([s, b, m], i) => (
          <div key={s} className={`kpi ${i === 0 ? 'hl' : ''}`}>
            <span>{s}</span>
            <b>{b}</b>
            <small>{m}</small>
          </div>
        ))}
      </div>
      <div className="xgrid">
        <div className="panel">
          <div className="sub-h">
            <h2>많이 나온 키워드</h2>
            <small>
              글 수 · {md(tw.start)}~{md(tw.end)} vs {md(lw.start)}~{md(lw.end)}
            </small>
          </div>
          <div className="legend">
            <span>
              <i className="c-now" />
              이번 주
            </span>
            <span>
              <i className="c-prev" />
              지난주
            </span>
          </div>
          {trend.keywords.map((k) => {
            const d = k.now - k.prev
            const e = eligible(k)
            const ch = e ? `${Math.round((d / k.prev) * 100)}%` : `${d}건`
            return (
              <button key={k.keyword} className={`kwrow ${kw === k.keyword ? 'on' : ''}`} aria-pressed={kw === k.keyword} title={`${k.keyword}\n이번 주 ${k.now}건 · 지난주 ${k.prev}건${e ? '' : '\n5건 미만이라 급상승에서 빼요'}`} onClick={() => setPicked(k.keyword)}>
                <span className="nm">{k.keyword}</span>
                <span className="bars">
                  <i className="c-now" style={{ width: `${(k.now / mx) * 100}%` }} />
                  <i className="c-prev" style={{ width: `${(k.prev / mx) * 100}%` }} />
                </span>
                <span className={`ch ${d > 0 && e ? 'up' : 'dn'}`}>
                  {d > 0 ? '+' : ''}
                  {ch}
                </span>
              </button>
            )
          })}
          <p className="note">지난주나 이번 주가 5건 미만이면 급상승에서 빼요.</p>
        </div>
        <div>
          <div className="panel">
            <div className="sub-h">
              <h2>{kw ? `‘${kw}’ 검색 관심도` : '검색 관심도'}</h2>
              <small>네이버 데이터랩 · 최근 8주</small>
            </div>
            {search ? <Spark keyword={kw ?? ''} weeks={search.weeks} periods={search.periods} /> : <p className="empty">{trend.search_available ? '이 키워드의 검색 관심도를 가져오지 못했어요.' : '네이버 데이터랩을 연결하면 검색 관심도를 볼 수 있어요.'}</p>}
            <p className="note">가장 많이 검색된 주를 100으로 둔 상대값이에요.</p>
          </div>
          <div className="panel">
            <div className="sub-h">
              <h2>연령대별 관심 변화</h2>
              <small>4주 전 대비</small>
            </div>
            {search
              ? AGES.map((g, i) => {
                  const v = ages[i]
                  if (v === null || v === undefined)
                    return (
                      <div key={g} className="hbar dv" title={`${g} · 4주 전 검색량이 없어 계산하지 않았어요`}>
                        <span>{g}</span>
                        <span />
                        <b>-</b>
                      </div>
                    )
                  const w = (Math.abs(v) / am) * 50
                  return (
                    <div key={g} className={`hbar dv ${v < 0 ? 'neg' : ''}`} title={`${g} · 4주 전보다 ${signed(v)}%`}>
                      <span>{g}</span>
                      <span>
                        <i style={{ width: `${w}%`, marginLeft: `${v < 0 ? 50 - w : 50}%` }} />
                      </span>
                      <b>{signed(v)}%</b>
                    </div>
                  )
                })
              : null}
            <p className="note">연령대마다 따로 조회한 상대값이라 연령대끼리 검색량 크기는 비교할 수 없어요. 각 연령대 안에서 4주 전보다 얼마나 늘었는지만 보여 줘요.</p>
          </div>
        </div>
      </div>
      <p className="note">
        {wf.mode === 'mock' ? '예시 데이터예요. ' : ''}몇 시에 올리면 반응이 좋은지는 실제 게시물 반응 데이터(인스타그램 인사이트)를 연결한 뒤에 볼 수 있어요.
      </p>
      <XBar wf={wf} onBack={onBack} />
    </div>
  )
}
