import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

export interface Profile {
  name: string
  email: string
  avatar?: string
}

export function Avatar({ user, large }: { user: Profile; large?: boolean }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className={`avatar${large ? ' lg' : ''}`} aria-hidden="true">
      {user.avatar && !broken ? <img src={user.avatar} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : user.name.trim().charAt(0) || '?'}
    </span>
  )
}


export default function ProfileMenu({ user, onMe, onLogout }: { user: Profile; onMe: () => void; onLogout: () => void }) {
  const [on, setOn] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!on) return
    const click = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOn(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOn(false)
      btn.current?.focus()
    }
    document.addEventListener('click', click)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('click', click)
      document.removeEventListener('keydown', key)
    }
  }, [on])

  const pick = (f: () => void) => () => {
    setOn(false)
    f()
  }

  return (
    <div className="prof" ref={box}>
      <button ref={btn} className="avatar-btn" aria-haspopup="menu" aria-expanded={on} aria-label="내 프로필 메뉴" onClick={() => setOn((v) => !v)}>
        <Avatar user={user} />
      </button>
      {on ? (
        <div className="pmenu" role="menu">
          <div className="who">
            <b>{user.name}</b>
            <small>{user.email}</small>
          </div>
          <button role="menuitem" onClick={pick(onMe)}>
            <Icon name="layers" />내 카드뉴스
          </button>
          <button role="menuitem" onClick={pick(onLogout)}>
            <Icon name="logout" />
            로그아웃
          </button>
        </div>
      ) : null}
    </div>
  )
}
