import type { Feed, FeedList, Material, SourceType } from '../api/types'
import { SAMPLES } from './samples'

const LICENSE: Record<SourceType, string> = {
  보도자료: '공공누리 제1유형',
  공고문: '공공 공고 · 출처 표기',
  안내문: '출처 표기',
  공지문: '내 기관 글',
  뉴스: '링크만 제공',
}

// 샘플 모드용 예시 글. 앞의 두 건만 샘플 원문이 있어 끝까지 만들어 볼 수 있다
function at(daysAgo: number, hour: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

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

export const DEMO_MATERIALS: Material[] = [
  fromSample(0, ['청년 자산형성', '저축 지원', '중위소득'], at(0, 6)),
  demo(1, '2027년 청년 창업 지원사업 통합 공고', '공고문', 'K-Startup', ['청년 창업', '사업화 지원'], at(0, 6)),
  demo(2, '기초생활수급 가구 생계급여 내년 6.5% 인상…4인 가구 월 207만 원', '보도자료', '대한민국 정책브리핑', ['생계급여', '기준 중위소득'], at(0, 6)),
  demo(3, '청년 월세 지원 신청 12월 말까지 연장', '안내문', '온통청년', ['청년 월세', '주거 지원'], at(0, 6)),
  demo(4, '연말 청년 채용 문 좁아져…공공기관 하반기 채용은 늘어', '뉴스', '네이버 뉴스 검색', ['청년 취업', '공공기관 채용'], at(0, 6)),
  demo(5, '겨울 계절학기 수강 신청 안내', '공지문', '우리 학교 학사 공지', ['계절학기', '대학생'], at(0, 6)),
  fromSample(1, ['문화예술패스', '청년 문화'], at(1, 18)),
  demo(7, '소상공인 스마트상점 기술보급 사업 참여 모집 공고', '공고문', '기업마당', ['소상공인', '디지털 전환'], at(1, 18)),
  demo(8, '겨울철 에너지바우처 신청 방법 안내', '안내문', '복지로', ['에너지바우처', '취약계층'], at(1, 6)),
  demo(9, '늘봄학교 내년 전 학년 확대…돌봄 공백 줄어들까', '뉴스', '네이버 뉴스 검색', ['늘봄학교', '돌봄'], at(1, 6)),
  demo(10, '2027학년도 1학기 국가장학금 1차 신청 안내', '공지문', '우리 학교 학사 공지', ['국가장학금', '대학생'], at(2, 18)),
  demo(11, '국민내일배움카드 내년 지원 한도 확대', '보도자료', '대한민국 정책브리핑', ['직업훈련', '청년 취업'], at(2, 6)),
]

export const DEMO_FEEDS: FeedList = {
  builtin: [
    { name: '대한민국 정책브리핑', kind: '보도자료', hidden: false },
    { name: '기업마당', kind: '공고문', hidden: false },
    { name: 'K-Startup', kind: '공고문', hidden: false },
    { name: '온통청년', kind: '안내문', hidden: false },
    { name: '복지로', kind: '안내문', hidden: false },
    { name: '네이버 뉴스 검색', kind: '뉴스', hidden: false },
  ],
  mine: [{ id: 'demo-feed', name: '우리 학교 학사 공지', kind: '공지문', url: 'https://example.com/notice/rss', check_time: 'both', checked_at: null, enabled: true } satisfies Feed],
}

/** 예약 수집(06:00·18:00 무렵) 중 다음 차례 */
export function nextCollectLabel(now = new Date()): string {
  const h = now.getHours()
  return h < 6 ? '오늘 06:00' : h < 18 ? '오늘 18:00' : '내일 06:00'
}

/** '오늘 06:00', '어제 18:00', '12.1 18:00' */
export function collectedLabel(iso: string): string {
  const d = new Date(iso)
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5)
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return `${days === 0 ? '오늘' : days === 1 ? '어제' : `${d.getMonth() + 1}.${d.getDate()}`} ${hm}`
}
