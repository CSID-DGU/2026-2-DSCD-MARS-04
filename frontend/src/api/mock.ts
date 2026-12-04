/** 백엔드 없이 샘플 데이터로 동작하는 모의 API. 동작·지연·응답 형태를 실서버와 맞춘다. */
import { DEMO_FEEDS, DEMO_MATERIALS, DEMO_TREND, kstDayStart } from '../data/materials'
import { SAMPLES, type Sample } from '../data/samples'
import type { Card, CardFields, CheckResult, Document, ExportRecord, Job } from '../types/domain'
import { CARD_FIELD_KEYS } from '../types/domain'
import { ApiError, type CardSyncApi, type DocumentIn, type ExtractedSource, type FeedList, type MyDocument, type SourceOption, type StartedJob } from './types'

const DELAY = { analysis: 5000, generation: 9000, check: 5000 }
const STAGES: Record<Job['kind'], string[]> = {
  analysis: ['split', 'analysis', 'titles'],
  generation: ['cards', 'images', 'layout'],
  check: ['evidence', 'check', 'verdict'],
}

interface State {
  sample: Sample
  document: Document
  cards: Card[]
  selectionVersion: number
  cardsSelectionVersion: number | null
}

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o))
const pickFields = (c: CardFields): Partial<CardFields> => {
  const o: Partial<CardFields> = {}
  for (const k of CARD_FIELD_KEYS) {
    const v = c[k]
    if (v !== undefined && v !== null) (o as Record<string, unknown>)[k] = v
  }
  return o
}
const sameFields = (a: CardFields, b: CardFields) => JSON.stringify(pickFields(a)) === JSON.stringify(pickFields(b))

export function cardText(c: CardFields): string {
  const p: (string | null | undefined)[] = [c.category, c.title, c.body, c.cta, ...(c.items ?? [])]
  if (c.left) p.push(`${c.left.label}: ${c.left.value}`)
  if (c.right) p.push(`${c.right.label}: ${c.right.value}`)
  return p.filter(Boolean).join('\n')
}

/** 숫자 규칙: 근거 원문에 없는 숫자가 카드에 있으면 bad. (backend/ai/verification/consistency/numbers.py 와 같은 취지) */
function numberRule(card: Card, source: string): CheckResult {
  const src = source.replace(/,/g, '')
  const nums = (cardText(card).match(/\d+(?:[.,]\d+)*/g) ?? []).filter((x) => !src.includes(x.replace(/,/g, '')))
  if (nums.length)
    return {
      card_id: card.card_id,
      verdict: 'bad',
      summary: '원문에 없는 숫자가 들어갔어요.',
      issues: nums.map((x) => ({ type: '수치 변경', source_span: '', card_span: x, explanation: `‘${x}’은 근거 원문에 없는 숫자예요.` })),
      by: 'rule',
    }
  return {
    card_id: card.card_id,
    verdict: 'warn',
    summary: '숫자·날짜는 원문과 같아요. 조건과 서술어가 원문과 같은지 확인해 주세요.',
    issues: [],
    by: 'rule',
  }
}

export function createMockApi(): CardSyncApi {
  const docs = new Map<string, State>()
  const feeds: FeedList = clone(DEMO_FEEDS)
  const jobs = new Map<string, Job>()

  function state(id: string): State {
    const s = docs.get(id)
    if (!s) throw new ApiError(404, '존재하지 않는 문서입니다.')
    return s
  }

  function startJob(kind: Job['kind'], documentId: string, ms: number, done: () => void): StartedJob {
    const job: Job = { job_id: `job-${Math.random().toString(36).slice(2, 8)}`, kind, status: 'running', stage: STAGES[kind][0], document_id: documentId, error: null, elapsed_seconds: null }
    jobs.set(job.job_id, job)
    const started = Date.now()
    STAGES[kind].forEach((st, i) => setTimeout(() => (job.stage = st), (ms / STAGES[kind].length) * i))
    setTimeout(() => {
      done()
      job.status = 'succeeded'
      job.elapsed_seconds = (Date.now() - started) / 1000
    }, ms)
    return { document_id: documentId, job_id: job.job_id }
  }

  const sourceOf = (s: State, c: Card) => {
    const m = new Map(s.document.sentences.map((x) => [x.sentence_id, x.text]))
    return c.sids.map((id) => m.get(id)).filter(Boolean).join(' ')
  }

  function resolveCheck(s: State, c: Card): CheckResult {
    const original = s.sample.cards.find((x) => x.card_id === c.card_id)
    if (original && sameFields(c, original)) return { ...s.sample.checks[c.card_id], card_id: c.card_id }
    if (c.repair && sameFields(c, { ...c, ...c.repair.fields })) return { ...c.repair.check, lint: c.repair.lint ?? [] }
    return numberRule(c, sourceOf(s, c))
  }

  return {
    mode: 'mock',
    health: async () => ({ status: 'mock', openai_key_configured: false }),
    sources: async (): Promise<SourceOption[]> =>
      SAMPLES.map((s) => ({ key: s.key, title: s.document.source.title ?? '', url: s.document.source.source_url ?? '', date: s.document.source.date ?? '', sentence_count: s.document.sentences.length })),
    sourceText: async (key) => {
      const s = SAMPLES.find((x) => x.key === key)
      if (!s) return null
      return { text: s.document.sentences.map((x) => x.text).join('\n'), title: s.document.source.title, source_url: s.document.source.source_url, source_name: s.document.source.source_name, license: s.document.source.license }
    },
    // 샘플 모드: 목록에 있는 기사 주소만 본문을 돌려준다
    extractSource: async (url: string): Promise<ExtractedSource> => {
      await new Promise((r) => setTimeout(r, 1200))
      const id = url.split('newsId=')[1]?.split('&')[0]
      const s = SAMPLES.find((x) => id && (x.document.source.source_url ?? '').includes(`newsId=${id}`))
      if (!s) throw new ApiError(422, '샘플 모드에서는 최근 정책브리핑 목록의 기사만 가져올 수 있어요.')
      const text = s.document.sentences.map((x) => x.text).join('\n')
      return { source_url: s.document.source.source_url ?? url, source_name: '대한민국 정책브리핑', title: s.document.source.title ?? '', text, published: s.document.source.date ?? null, char_count: text.length }
    },
    materials: async (q) => {
      const hidden = new Set(feeds.builtin.filter((b) => b.hidden).map((b) => b.name))
      const visible = DEMO_MATERIALS.filter((m) => !hidden.has(m.org))
      const items = visible.filter((m) => (!q?.type || m.source_type === q.type) && (!q?.keyword || m.keywords.includes(q.keyword)))
      const today = kstDayStart()
      return { items: clone(items), today_count: visible.filter((m) => new Date(m.collected_at).getTime() >= today).length, week_count: 126, last_collected_at: DEMO_MATERIALS[0].collected_at }
    },
    feeds: async () => clone(feeds),
    addFeed: async (body) => {
      const name = body.name.trim()
      const url = body.url.trim()
      if (!name) throw new ApiError(400, '출처 이름을 적어 주세요.')
      if (!/^https?:\/\/\S+\.\S+/i.test(url)) throw new ApiError(400, '주소는 http:// 또는 https://로 시작해야 해요.')
      if (feeds.mine.some((f) => f.url === url)) throw new ApiError(409, '이미 등록한 주소예요.')
      const feed = { id: `feed-${feeds.mine.length + 1}`, name, url, kind: '공지문' as const, check_time: body.check_time, checked_at: null, enabled: true }
      feeds.mine.push(feed)
      return clone(feed)
    },
    updateFeed: async (id, body) => {
      const feed = feeds.mine.find((f) => f.id === id)
      if (!feed) throw new ApiError(404, '존재하지 않는 출처입니다.')
      Object.assign(feed, body)
      return clone(feed)
    },
    deleteFeed: async (id) => {
      if (!feeds.mine.some((f) => f.id === id)) throw new ApiError(404, '존재하지 않는 출처입니다.')
      feeds.mine = feeds.mine.filter((f) => f.id !== id)
    },
    hideSource: async (name, hidden) => {
      const src = feeds.builtin.find((b) => b.name === name)
      if (!src) throw new ApiError(404, '존재하지 않는 출처입니다.')
      src.hidden = hidden
    },
    weeklyTrend: async () => clone(DEMO_TREND),
    createDocument: async (body: DocumentIn) => {
      const text = body.text.trim()
      if (!text) throw new ApiError(400, '원문이 비어 있습니다.')
      const sample = SAMPLES.find((s) => body.source_url === s.document.source.source_url || s.document.sentences.some((x) => text.includes(x.text)))
      if (!sample) throw new ApiError(422, '이 주소의 원문을 불러오지 못했어요. 최근 정책브리핑 목록에서 선택해 주세요.')
      const id = `${sample.document.document_id}-${docs.size + 1}`
      const st: State = { sample, document: { ...clone(sample.document), document_id: id, status: 'analyzing' }, cards: [], selectionVersion: 0, cardsSelectionVersion: null }
      docs.set(id, st)
      return startJob('analysis', id, DELAY.analysis, () => (st.document.status = 'analyzed'))
    },
    getJob: async (jobId) => {
      const j = jobs.get(jobId)
      if (!j) throw new ApiError(404, '존재하지 않는 작업입니다.')
      return { ...j }
    },
    getDocument: async (id) => {
      const s = state(id)
      if (s.document.status === 'analyzing') throw new ApiError(409, '아직 분석 중인 문서입니다.')
      return clone(s.document)
    },
    putSelection: async (id, groupIds) => {
      const s = state(id)
      if (!groupIds.length) throw new ApiError(400, '선택된 그룹이 없습니다.')
      const ordered = s.document.groups.map((g) => g.group_id).filter((g) => groupIds.includes(g))
      if (JSON.stringify(ordered) !== JSON.stringify(s.document.required_group_ids)) s.selectionVersion++
      s.document.required_group_ids = ordered
      return { cards_outdated: s.cards.length > 0 && s.cardsSelectionVersion !== s.selectionVersion }
    },
    createCards: async (id, overwrite) => {
      const s = state(id)
      if (!s.document.required_group_ids.length) throw new ApiError(400, '선택된 그룹이 없습니다.')
      if (s.cards.length && !overwrite) throw new ApiError(409, '이미 만든 카드가 있습니다.')
      const sel = new Set(s.document.groups.filter((g) => s.document.required_group_ids.includes(g.group_id)).flatMap((g) => g.sentence_ids))
      return startJob('generation', id, DELAY.generation, () => {
        s.cards = clone(s.sample.cards)
          .filter((c) => c.group_id === null || c.sids.some((x) => sel.has(x)))
          .map((c, i) => ({ ...c, order: i + 1 }))
        s.cardsSelectionVersion = s.selectionVersion
        s.document.status = 'generated'
      })
    },
    listCards: async (id) => clone(state(id).cards),
    patchCard: async (id, cardId, expectedVersion, fields: Partial<CardFields>) => {
      const s = state(id)
      const c = s.cards.find((x) => x.card_id === cardId)
      if (!c) throw new ApiError(404, '존재하지 않는 카드입니다.')
      if (c.version !== expectedVersion) throw new ApiError(409, '다른 곳에서 먼저 수정했습니다. 새로 고친 뒤 다시 시도하세요.')
      const next = { ...c, ...fields }
      if (sameFields(next, c)) return clone(c)
      Object.assign(c, fields, { version: c.version + 1, status: 'pending' as const })
      return clone(c)
    },
    createChecks: async (id, cardIds) => {
      const s = state(id)
      const targets = s.cards.filter((c) => c.sids.length && (cardIds ? cardIds.includes(c.card_id) : c.status === 'unchecked' || c.status === 'pending'))
      if (!targets.length) throw new ApiError(409, '검사할 카드가 없습니다.')
      const versions = new Map(targets.map((c) => [c.card_id, c.version]))
      const job = startJob('check', id, DELAY.check, () => {
        for (const c of targets) {
          if (c.version !== versions.get(c.card_id)) continue
          const check = { ...resolveCheck(s, c), card_version: c.version }
          c.check = check
          c.status = check.verdict
          // 숫자 규칙에 걸리면 원문과 일치했던 생성 직후 문구를 수정안으로 낸다
          const original = s.sample.cards.find((x) => x.card_id === c.card_id)
          const passed = original && s.sample.checks[c.card_id]?.verdict === 'ok'
          if (check.by === 'rule' && check.verdict === 'bad' && passed && !(c.repair && !sameFields({ ...c, ...c.repair.fields }, c)))
            c.repair = { fields: pickFields(original), check: { ...s.sample.checks[c.card_id], card_id: c.card_id } }
        }
      })
      return { job_id: job.job_id, card_ids: targets.map((c) => c.card_id) }
    },
    // 내 카드뉴스 예시: 청년내일저축계좌는 AI 수정안으로 고친 상태, 문화예술패스는 확인 필요 문구 1개가 남은 상태로 만들어 두고 열 수 있게 한다
    myDocuments: async (): Promise<MyDocument[]> => {
      const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
      const out: MyDocument[] = SAMPLES.map((sample, i) => {
        const id = `demo-${sample.key}`
        if (!docs.has(id)) {
          const cards = clone(sample.cards).map((c) => {
            const fixed = sample.key === 'savings' && c.repair ? { ...c, ...c.repair.fields, version: 2 } : c
            const check = fixed.version === 2 ? c.repair?.check : c.sids.length ? sample.checks[c.card_id] : undefined
            return check ? { ...fixed, check: { ...check, card_id: c.card_id, card_version: fixed.version }, status: check.verdict } : fixed
          })
          docs.set(id, { sample, document: { ...clone(sample.document), document_id: id, status: 'generated' }, cards, selectionVersion: 0, cardsSelectionVersion: 0 })
        }
        const [c1, c2, c3] = sample.cards
        const at = ago(24 * i + 2)
        return {
          document_id: id,
          title: sample.document.source.title ?? '',
          created_at: ago(24 * i + 3),
          card_count: state(id).cards.length,
          unchecked: 0,
          remaining: sample.key === 'artpass' ? [{ card_id: c3.card_id, field_path: 'title', type: '정보 누락', text: c3.title, at }] : [],
          fixes:
            sample.key === 'savings' && c1.repair && c2.repair
              ? [
                  { card_id: c1.card_id, field_path: 'title', type: '정보 누락', before: c1.title, after: c1.repair.fields.title ?? '', at, origin: 'ai' },
                  { card_id: c1.card_id, field_path: 'category', type: '정보 누락', before: c1.category ?? '', after: c1.repair.fields.category ?? '', at, origin: 'ai' },
                  // 고친 방식 기록이 없던 때의 예시
                  { card_id: c2.card_id, field_path: 'body', type: '정보 누락', before: c2.body ?? '', after: c2.repair.fields.body ?? '', at },
                ]
              : [],
        }
      })
      out.push({ document_id: 'demo-library', title: '구립도서관 겨울방학 독서교실 참가자 모집', created_at: ago(24 * 5), card_count: 5, unchecked: 0, remaining: [], fixes: [] })
      return out
    },
    publishInstagram: async () => {
      await new Promise((r) => setTimeout(r, 800))
      return { status: 'demo' as const }
    },
    record: async (id): Promise<ExportRecord> => {
      const s = state(id)
      const selected = new Set(s.document.required_group_ids)
      return {
        exported_at: new Date().toISOString(),
        document_id: id,
        source: s.document.source,
        sentences: s.document.sentences,
        groups: s.document.groups.map((g) => ({ ...g, selected: selected.has(g.group_id) })),
        cards: clone(s.cards),
        unverified_card_count: s.cards.filter((c) => c.status !== 'ok').length,
      }
    },
  }
}
