import type { Feed, FeedList, Material, SourceType, WeeklyTrend } from '../api/types'
import { SAMPLES } from './samples'

const LICENSE: Record<SourceType, string> = {
  보도자료: '공공누리 제1유형',
  공고문: '공공 공고 · 출처 표기',
  안내문: '출처 표기',
  공지문: '내 기관 글',
  뉴스: '링크만 제공',
}

// 수집 일정·표시는 사용자 기기 시간대와 상관없이 한국 시간 기준이다
const KST_MS = 9 * 3600e3
const kst = (t: number) => new Date(t + KST_MS)

/** 한국 시간으로 그날 0시의 시각(ms) */
export function kstDayStart(t = Date.now()): number {
  return Math.floor((t + KST_MS) / 864e5) * 864e5 - KST_MS
}

/** 지금 기준 가장 최근 예약 수집(06:00·18:00) 시각에서 k번 전 차례 */
function slot(k: number, t = Date.now()): string {
  const day = kstDayStart(t)
  const h = kst(t).getUTCHours()
  const latest = h >= 18 ? day + 18 * 3600e3 : h >= 6 ? day + 6 * 3600e3 : day - 6 * 3600e3
  return new Date(latest - k * 12 * 3600e3).toISOString()
}

// 샘플 모드용 예시 글. 앞의 두 건만 샘플 원문이 있어 끝까지 만들어 볼 수 있다
const fromSample = (i: number, kw: string[], collected: string): Material => {
  const s = SAMPLES[i].document
  return {
    id: `demo-${SAMPLES[i].key}`,
    source_type: '보도자료',
    org: '대한민국 정책브리핑',
    url: s.source.source_url ?? '',
    title: s.source.title ?? '',
    category: null,
    published_at: s.source.date ?? null,
    body: s.sentences.map((x) => x.text).join('\n'),
    keywords: kw,
    license: LICENSE.보도자료,
    collected_at: collected,
  }
}

const demo = (n: number, title: string, type: SourceType, org: string, kw: string[], collected: string): Material => ({
  id: `demo-${n}`,
  source_type: type,
  org,
  url: `https://example.com/cardsync-demo/${n}`,
  title,
  category: null,
  published_at: null,
  body: null,
  keywords: kw,
  license: LICENSE[type],
  collected_at: collected,
})

// 제목·번호·분류·날짜는 2026-12-04 동국대학교 학사 공지 목록 그대로
const dongguk = (seq: number, title: string, category: string, date: string, kw: string[], collected: string): Material => ({
  ...demo(seq, title, '공지문', '동국대학교 학사 공지', kw, collected),
  url: `https://www.dongguk.edu/article/HAKSANOTICE/detail/${seq}`,
  category,
  published_at: date,
  license: '출처 표기',
})

export const DEMO_MATERIALS: Material[] = [
  fromSample(0, ['청년 자산형성', '저축 지원', '중위소득'], slot(0)),
  dongguk(26767225, '2027학년도 1학기 교직복수(연계)전공 이수예정자 선발 안내', '교직', '2026-12-04', ['교직복수전공', '이수예정자'], slot(0)),
  demo(2, '기초생활수급 가구 생계급여 내년 6.5% 인상…4인 가구 월 207만 원', '보도자료', '대한민국 정책브리핑', ['생계급여', '기준 중위소득'], slot(0)),
  dongguk(26767213, '2026학년도 겨울계절학기 최종 개설·폐강 교과목 및 폐강대체신청 안내', '계절학기', '2026-12-03', ['계절학기', '폐강대체신청'], slot(0)),
  demo(5, '겨울 계절학기 수강 신청 안내', '공지문', '우리 학교 학사 공지', ['계절학기', '대학생'], slot(0)),
  fromSample(1, ['문화예술패스', '청년 문화'], slot(1)),
  dongguk(26767186, '2027학년도 1학기 다전공(복수·연계·융합전공) 및 나노·마이크로디그리 신청 안내(12.2.(수)~12.29.(화))', '학적', '2026-12-01', ['다전공', '마이크로디그리'], slot(1)),
  dongguk(26767165, '2026학년도 2학기 학부 성적처리 일정 및 유의사항 안내', '수업/성적', '2026-11-30', ['성적처리', '강의평가'], slot(2)),
  demo(10, '2027학년도 1학기 국가장학금 1차 신청 안내', '공지문', '우리 학교 학사 공지', ['국가장학금', '대학생'], slot(3)),
  demo(11, '국민내일배움카드 내년 지원 한도 확대', '보도자료', '대한민국 정책브리핑', ['직업훈련', '청년 취업'], slot(4)),
]

export const DEMO_FEEDS: FeedList = {
  builtin: [
    { name: '대한민국 정책브리핑', kind: '보도자료', hidden: false },
    { name: '동국대학교 학사 공지', kind: '공지문', hidden: false },
  ],
  mine: [{ id: 'demo-feed', name: '우리 학교 학사 공지', kind: '공지문', url: 'https://example.com/notice/rss', check_time: 'both', checked_at: null, enabled: true } satisfies Feed],
}

/** 예약 수집(06:00·18:00 무렵) 중 다음 차례 */
export function nextCollectLabel(now = new Date()): string {
  const h = kst(now.getTime()).getUTCHours()
  return h < 6 ? '오늘 06:00' : h < 18 ? '오늘 18:00' : '내일 06:00'
}

/** '오늘 06:00', '어제 18:00', '12.1 18:00' */
export function collectedLabel(iso: string): string {
  const t = new Date(iso).getTime()
  const d = kst(t)
  const days = Math.round((kstDayStart() - kstDayStart(t)) / 864e5)
  const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  return `${days === 0 ? '오늘' : days === 1 ? '어제' : `${d.getUTCMonth() + 1}.${d.getUTCDate()}`} ${hm}`
}

// 시안 v11의 예시 수치 그대로. a는 연령대별 4주 전 대비 증가율(%)
const KW: [string, number, number, number[], number[]][] = [
  ['청년 취업', 18, 9, [58, 61, 57, 63, 70, 74, 88, 100], [9, 34, 22, 6, -3, -8]],
  ['청년 자산형성', 14, 6, [35, 33, 40, 38, 44, 52, 71, 100], [14, 61, 38, 12, 2, -5]],
  ['기준 중위소득', 12, 10, [70, 72, 68, 75, 80, 77, 92, 100], [-2, 11, 17, 24, 19, 13]],
  ['주거 지원', 11, 12, [90, 100, 95, 88, 84, 86, 82, 80], [-6, -9, -4, -2, 1, -3]],
  ['돌봄', 9, 4, [40, 42, 45, 50, 49, 61, 79, 100], [-1, 6, 48, 31, 7, 10]],
  ['에너지바우처', 8, 3, [20, 24, 31, 38, 52, 66, 85, 100], [3, 8, 21, 44, 67, 82]],
  ['직업훈련', 7, 8, [80, 84, 90, 100, 92, 88, 85, 83], [-4, -7, -2, 3, -5, -8]],
  ['문화예술패스', 5, 6, [100, 82, 70, 61, 55, 62, 58, 54], [-18, -12, -3, 2, -1, 0]],
]
const PERIODS = ['2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24', '2026-12-01']

export const DEMO_TREND: WeeklyTrend = {
  computed_at: slot(0),
  this_week: { start: '2026-12-01', end: '2026-12-07', count: 126 },
  last_week: { start: '2026-11-24', end: '2026-11-30', count: 118 },
  top_type: { type: '보도자료', count: 52 },
  last_collected_at: slot(0),
  collect_ok: true,
  keywords: KW.map(([keyword, now, prev]) => ({ keyword, now, prev })),
  search: Object.fromEntries(KW.map(([k, , , weeks, ages]) => [k, { periods: PERIODS, weeks, ages }])),
  search_available: true,
}
