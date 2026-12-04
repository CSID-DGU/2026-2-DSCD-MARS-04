/** 프론트가 쓰는 백엔드 인터페이스. http.ts(실서버)와 mock.ts(샘플)가 같은 모양으로 구현한다. */
import type { Card, CardFields, Document, ExportRecord, Job } from '../types/domain'

export interface SourceOption {
  key: string
  title: string
  url: string
  date: string
  sentence_count: number
}

export interface DocumentIn {
  text: string
  title?: string | null
  source_url?: string | null
  source_name?: string | null
  license?: string | null
}

/** 정책브리핑 주소에서 가져온 제목·본문 (베타). 사람이 확인한 뒤 분석에 쓴다 */
export interface ExtractedSource {
  source_url: string
  source_name: string
  title: string
  text: string
  published: string | null
  char_count: number
}

export const SOURCE_TYPES = ['보도자료', '공고문', '안내문', '공지문', '뉴스'] as const
export type SourceType = (typeof SOURCE_TYPES)[number]

/** 예약 실행이 모아 둔 글 하나 (오늘의 소재). 뉴스는 body 없이 링크만 온다 */
export interface Material {
  id: string
  source_type: SourceType
  org: string
  url: string
  title: string
  category: string | null
  published_at: string | null
  body: string | null
  keywords: string[]
  license: string
  collected_at: string
}

export interface MaterialList {
  items: Material[]
  today_count: number
  week_count: number
  last_collected_at: string | null
}

export type CheckTime = 'both' | 'am' | 'pm'

export interface Feed {
  id: string
  name: string
  kind: SourceType
  url: string
  check_time: CheckTime
  checked_at: string | null
  enabled: boolean
}

export interface FeedList {
  /** hidden: 내 목록에서 숨긴 공용 출처(수집은 계속) */
  builtin: { name: string; kind: SourceType; hidden: boolean }[]
  mine: Feed[]
}

export interface WeekRange {
  start: string
  end: string
  count: number
}

/** 예약 실행이 하루 한 번 계산해 저장한 이번 주 이슈. 화면은 이 값만 읽는다 */
export interface WeeklyTrend {
  computed_at: string
  this_week: WeekRange
  last_week: WeekRange
  top_type: { type: SourceType; count: number } | null
  last_collected_at: string | null
  collect_ok: boolean
  /** 이번 주 많이 나온 키워드와 각 주의 글 수 */
  keywords: { keyword: string; now: number; prev: number }[]
  /** 네이버 데이터랩 검색 관심도. weeks: 최근 8주 상대값(최댓값 100), ages: 연령대별 4주 전 대비 증가율(%) */
  search: Record<string, { periods: string[]; weeks: number[]; ages: (number | null)[] }>
  search_available: boolean
}

export interface StartedJob {
  document_id: string
  job_id: string
}

export type EditOrigin = 'ai' | 'manual'

/** 문구 = 카드의 검사 단위 필드(title, body, items[i] …) */
export interface PhraseLeft {
  card_id: string
  field_path: string
  /** 검사기가 붙인 유형 이름 그대로 */
  type: string
  text: string
  at: string | null
}

export interface PhraseFix {
  card_id: string
  field_path: string
  type: string
  before: string
  after: string
  at: string | null
  /** 고친 방식 기록이 있을 때만 */
  origin?: EditOrigin
}

export interface MyDocument {
  document_id: string
  title: string
  created_at: string | null
  card_count: number
  /** 지금 버전을 아직 검사하지 않은 카드 수 */
  unchecked: number
  remaining: PhraseLeft[]
  fixes: PhraseFix[]
}

export class ApiError extends Error {
  code: number
  constructor(code: number, message: string) {
    super(message)
    this.code = code
  }
}

/** not_connected: 계정·저장소 연결 전, demo: 예시 모드라 실제로 올리지 않음 */
export interface InstagramResult {
  status: 'published' | 'not_connected' | 'demo'
  media_id?: string
}

export interface CardSyncApi {
  readonly mode: 'http' | 'mock'
  health(): Promise<{ status: string; openai_key_configured: boolean; instagram_connected?: boolean }>
  /** 원문 입력 화면의 추천 목록 (mock은 샘플, http는 빈 목록) */
  sources(): Promise<SourceOption[]>
  /** 추천 목록에서 고른 원문의 본문 텍스트 (http는 없음) */
  sourceText(key: string): Promise<DocumentIn | null>
  /** 정책브리핑 기사 주소에서 제목·본문을 가져온다 (베타, 정책브리핑만 지원) */
  extractSource(url: string): Promise<ExtractedSource>
  /** 오늘의 소재: 모은 글 목록 (종류·키워드로 거르기) */
  materials(q?: { type?: SourceType; keyword?: string }): Promise<MaterialList>
  feeds(): Promise<FeedList>
  addFeed(body: { name: string; url: string; check_time: CheckTime }): Promise<Feed>
  updateFeed(id: string, body: { enabled?: boolean; check_time?: CheckTime }): Promise<Feed>
  /** 출처만 지운다. 이미 모은 글은 남는다 */
  deleteFeed(id: string): Promise<void>
  hideSource(name: string, hidden: boolean): Promise<void>
  /** 이번 주 이슈. 아직 집계 전이면 null */
  weeklyTrend(): Promise<WeeklyTrend | null>
  createDocument(body: DocumentIn): Promise<StartedJob>
  getJob(jobId: string): Promise<Job>
  getDocument(documentId: string): Promise<Document>
  putSelection(documentId: string, groupIds: string[]): Promise<{ cards_outdated: boolean }>
  createCards(documentId: string, overwrite: boolean): Promise<StartedJob>
  listCards(documentId: string): Promise<Card[]>
  /** origin: 고친 기록용 수정 출처(AI 제안대로/직접). 재검사 횟수 정책과는 무관하다 */
  patchCard(documentId: string, cardId: string, expectedVersion: number, fields: Partial<CardFields>, origin?: EditOrigin): Promise<Card>
  createChecks(documentId: string, cardIds?: string[]): Promise<{ job_id: string; card_ids: string[] }>
  record(documentId: string): Promise<ExportRecord>
  /** 카드 PNG(data URL)를 순서대로 보낸다. 서버가 검수 통과를 다시 확인한다 */
  publishInstagram(documentId: string, images: string[], caption: string): Promise<InstagramResult>
  /** 로그인한 사용자 본인이 최근 만든 카드뉴스와 고친 기록 */
  myDocuments(): Promise<MyDocument[]>
}

/**
 * 작업이 끝날 때까지 폴링한다. 작업은 20~30초 걸리므로 처음 15초는 1.5초, 그 뒤로는 3초 간격.
 * 대기 화면은 시간 기준으로 진행하므로 폴링 간격과 무관하다.
 */
export async function waitJob(api: CardSyncApi, jobId: string, onStage?: (stage: string | null) => void): Promise<Job> {
  const started = Date.now()
  for (;;) {
    const job = await api.getJob(jobId)
    onStage?.(job.stage)
    if (job.status === 'succeeded') return job
    if (job.status === 'failed') throw new ApiError(500, `작업 실패 (${job.error?.stage ?? '?'}: ${job.error?.type ?? '?'})`)
    const wait = Date.now() - started < 15_000 ? 1500 : 3000
    await new Promise((r) => setTimeout(r, wait))
  }
}
