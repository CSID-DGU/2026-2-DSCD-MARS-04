/**
 * API 선택. VITE_API_MODE=mock 이면 샘플, 아니면 백엔드(VITE_API_BASE, 기본 http://localhost:8000).
 * 백엔드 health 가 실패하면 mock 으로 내려간다 (resolveApi).
 */
import { createHttpApi } from './http'
import { createMockApi } from './mock'
import type { CardSyncApi } from './types'

export * from './types'

const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'
const MODE = import.meta.env.VITE_API_MODE || 'auto'
// App이 이 문구일 때 시연 영상 링크를 붙여 보여 준다
export const SERVER_OFF = '서버 비용을 줄이기 위해 지금은 서버를 잠시 꺼 두었어요. 서비스 화면은 시연 영상에서 확인하실 수 있어요.'

export async function resolveApi(): Promise<{ api: CardSyncApi; fallback: boolean }> {
  if (MODE === 'mock') return { api: createMockApi(), fallback: false }
  const http = createHttpApi(BASE)
  try {
    await http.health()
    return { api: http, fallback: false }
  } catch {
    if (MODE === 'http') throw new Error(SERVER_OFF)
    return { api: createMockApi(), fallback: true }
  }
}
