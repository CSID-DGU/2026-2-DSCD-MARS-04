import type { Session } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'
import { SERVER_OFF } from './api'
import { SourceContext } from './components/card/SourceContext'
import { sourceLabel } from './components/card/util'
import Guide, { guideSeen } from './components/common/Guide'
import Icon, { type IconName } from './components/common/Icon'
import Loading from './components/common/Loading'
import ProfileMenu, { type Profile } from './components/common/ProfileMenu'
import { signIn, supabase } from './lib/supabase'
import { STEP_NAMES, useWorkflow, type BusyKind, type Step } from './hooks/useWorkflow'
import CheckView from './views/CheckView'
import DownloadView from './views/DownloadView'
import EditView from './views/EditView'
import GroupsView from './views/GroupsView'
import InputView from './views/InputView'
import MyPage from './views/MyPage'
import Landing from './views/Landing'
import MaterialsView from './views/MaterialsView'
import TrendsView from './views/TrendsView'
import PreviewView from './views/PreviewView'
import './styles/app.css'
import './styles/workspace.css'
import './styles/extend.css'

const STEP_ICONS: IconName[] = ['src', 'pick', 'edit', 'verify', 'eye', 'upload']
const DEMO_USER: Profile = { name: '김마스', email: 'kim.mars@example.com' }
// 헤더 '소재 찾기' 메뉴로 여는 화면. 'work'는 기존 제작 단계 화면
type Page = 'work' | 'materials' | 'trends'
const PAGES: [Page, IconName, string][] = [
  ['materials', 'doc', '오늘의 소재'],
  // 이번 주 이슈는 키워드 기준을 다듬을 때까지 헤더에서 숨긴다. 다시 열려면 ['trends', 'spark', '이번 주 이슈']를 넣는다
]

export default function App() {
  const wf = useWorkflow()
  // 구글 로그인에서 돌아오면 ?start=1 이 붙어 있어 바로 작업 화면을 연다
  const [landing, setLanding] = useState(() => !new URLSearchParams(window.location.search).has('start'))
  const [session, setSession] = useState<Session | null>(null)
  const [expired, setExpired] = useState(false)
  const loggingOut = useRef(false)
  const [guide, setGuide] = useState(false)
  // 내 카드뉴스 화면. resume: 작업 화면에서 왔으면 '하던 작업으로 돌아가기', 랜딩에서 왔으면 '새 카드뉴스 만들기'
  const [me, setMe] = useState<{ resume: boolean } | null>(null)
  const [xpage, setXpage] = useState<Page>('work')
  const [keyword, setKeyword] = useState<string | null>(null)
  const authOn = !!supabase && wf.mode === 'http'
  const needLogin = authOn && !session

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      // Supabase가 주소의 로그인 정보를 읽은 뒤에 표시용 파라미터를 지운다
      if (window.location.search) window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    })
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN') setExpired(false)
      if (event === 'SIGNED_OUT') {
        setExpired(!loggingOut.current)
        loggingOut.current = false
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const start = () => (needLogin ? void signIn() : setLanding(false))
  const logout = () => {
    loggingOut.current = true
    void supabase?.auth.signOut()
  }

  // 세션이 끊기면(로그아웃·401) 작업 화면 대신 랜딩을 보여준다
  const onLanding = landing || needLogin
  const meta = session?.user.user_metadata ?? {}
  const user: Profile | null =
    authOn && session
      ? { name: meta.full_name ?? meta.name ?? session.user.email ?? '', email: session.user.email ?? '', avatar: meta.avatar_url ?? meta.picture }
      : wf.mode === 'mock' && !onLanding
        ? DEMO_USER
        : null
  const openMe = () => {
    setMe({ resume: !onLanding })
    setLanding(false)
  }
  const goLanding = () => {
    setMe(null)
    setLanding(true)
  }
  const page = me && !onLanding ? me : null
  useEffect(() => {
    document.body.classList.toggle('on-landing', onLanding)
    window.scrollTo(0, 0)
  }, [onLanding])

  // Alt+Shift+F: 검사 실패 상태 시연 (데모 기능)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey || e.code !== 'KeyF' || /INPUT|TEXTAREA/.test((document.activeElement as HTMLElement)?.tagName ?? '')) return
      if (wf.step === 2 && !wf.busy) {
        e.preventDefault()
        wf.simulateCheckFailure()
      }
    }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [wf])

  useEffect(() => {
    document.body.classList.toggle('xpage', xpage !== 'work')
    window.scrollTo(0, 0)
  }, [xpage])
  const back = () => setXpage('work')
  const openPage = (p: Page) => {
    setMe(null)
    setXpage(p)
  }

  const startGuide = () => {
    setXpage('work')
    if (wf.step !== 0) wf.go(0)
    setGuide(true)
  }
  // 작업 화면에 처음 들어오면 사용법 안내를 한 번 띄운다
  useEffect(() => {
    if (!onLanding && wf.ready && wf.step === 0 && !wf.busy && !guideSeen()) setGuide(true)
  }, [onLanding, wf.ready, wf.step, wf.busy])

  // 대기 화면 뒤 틀에 그릴 개수. 분석은 그룹 수를 모르니 평균(약 5개)에 맞추고,
  // 생성은 고른 묶음 수에 표지·마무리 카드 2장을 더하고, 검사는 카드 수를 쓴다.
  const skeletonCount = (kind: BusyKind) =>
    Math.min(10, kind === 'analysis' ? 5 : kind === 'generation' ? wf.selected.size + 2 : wf.cards.length || 5)

  const views = [GroupsView, EditView, CheckView, PreviewView, DownloadView]
  const View = views[wf.step - 1]
  const canShow = wf.step === 0 || (wf.document && (wf.step === 1 || wf.cards.length))

  return (
    <SourceContext.Provider value={sourceLabel(wf.document?.source)}>
      <header className="app-header">
        <div className="top-in">
          <a
            className="brand"
            id="home-link"
            href="#landing"
            aria-label="CardSync 랜딩으로"
            onClick={(e) => {
              e.preventDefault()
              goLanding()
            }}
          >
            <img className="wordmark" src="/wordmark.svg" alt="CardSync" />
          </a>
          {onLanding ? (
            <nav className="toplinks" aria-label="랜딩 바로가기">
              <a href="#probs">문제</a>
              <a href="#layers">과정</a>
              <a href="#bench">비교</a>
              <a href="#trust">출처</a>
              <a href="#start">시작하기</a>
            </nav>
          ) : null}
          <div className="header-actions">
            {onLanding ? null : (
              <nav className="xnav" aria-label="소재 찾기">
                {PAGES.map(([p, icon, label]) => {
                  const on = !page && xpage === p
                  return (
                    <button key={p} className={on ? 'on' : ''} aria-label={label} aria-current={on ? 'page' : undefined} disabled={!!wf.busy} onClick={() => openPage(p)}>
                      <Icon name={icon} />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </nav>
            )}
            {onLanding || page ? null : (
              <button className="btn small" onClick={startGuide} disabled={!!wf.busy}>
                <Icon name="help" />
                사용법
              </button>
            )}
            {expired && needLogin ? <span className="small error">로그인이 만료됐어요. 다시 로그인해 주세요.</span> : null}
            {user ? (
              <>
                {onLanding ? null : (
                  <button className="btn small" onClick={goLanding}>
                    처음으로
                  </button>
                )}
                {/* 데모(샘플 모드)는 로그인이 없어 로그아웃이 랜딩으로 돌아가기다 */}
                <ProfileMenu user={user} onMe={openMe} onLogout={authOn ? logout : goLanding} />
              </>
            ) : onLanding ? (
              <button className="landing-start" onClick={start}>
                시작하기
              </button>
            ) : authOn ? (
              <button className="gsi-btn" onClick={() => void signIn()} aria-label="Sign in with Google">
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>Sign in with Google</span>
              </button>
            ) : (
              <button className="btn small" onClick={goLanding}>
                처음으로
              </button>
            )}
          </div>
        </div>
        <nav className="wsteps" id="steps" aria-label="제작 단계" hidden={!!page}>
          {STEP_NAMES.map((name, i) => {
            const done = i !== wf.step && i <= wf.maxStep
            return (
              <button key={name} disabled={i > wf.maxStep || !!wf.busy} className={wf.step === i ? 'on' : done ? 'done' : ''} aria-current={wf.step === i ? 'step' : undefined} onClick={() => wf.go(i as Step)}>
                <b>{done ? <Icon name="check" /> : <Icon name={STEP_ICONS[i]} />}</b>
                {name}
              </button>
            )
          })}
        </nav>
      </header>
      <Landing onStart={start} />
      <main id="app" className="ws">
        {!wf.ready ? (
          <p className="muted">
            {wf.error === SERVER_OFF ? (
              <>
                서버 비용을 줄이기 위해 지금은 서버를 잠시 꺼 두었어요. 서비스 화면은{' '}
                <a href="https://youtu.be/MXU3zDVu6kk" target="_blank" rel="noreferrer">
                  시연 영상
                </a>
                에서 확인하실 수 있어요.
              </>
            ) : (
              (wf.error ?? '준비 중…')
            )}
          </p>
        ) : page && user ? (
          <MyPage
            wf={wf}
            user={user}
            resume={page.resume}
            onClose={() => setMe(null)}
          />
        ) : wf.busy ? (
          <Loading key={wf.busy.kind} kind={wf.busy.kind} count={skeletonCount(wf.busy.kind)} topics={wf.document?.groups.filter((g) => wf.selected.has(g.group_id)).map((g) => g.topic || g.headline)} />
        ) : xpage === 'trends' ? (
          <TrendsView
            wf={wf}
            onKeyword={(k) => {
              setKeyword(k)
              setXpage('materials')
            }}
            onBack={back}
          />
        ) : xpage === 'materials' ? (
          <MaterialsView wf={wf} keyword={keyword} setKeyword={setKeyword} onBack={back} />
        ) : wf.step === 0 || !canShow ? (
          <InputView wf={wf} onMore={() => setXpage('materials')} />
        ) : (
          <View wf={wf} />
        )}
      </main>
      {onLanding || page ? null : <Guide on={guide} step={wf.step} busy={wf.busy?.kind ?? null} onEnd={() => setGuide(false)} />}
    </SourceContext.Provider>
  )
}
