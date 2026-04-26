import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// ─── Design tokens (Forest Teal) ─────────────────────────────────────────────
export const SC = {
  // Sidebar
  sidebar:    '#064E3B',
  sideHov:    '#065F46',
  sideAct:    '#0D9488',
  // Brand
  teal:       '#0D9488',
  tealDark:   '#0F766E',
  tealDeep:   '#064E3B',
  tealLight:  '#CCFBF1',
  tealPale:   '#F0FDFA',
  tealMid:    '#14B8A6',
  // Accents
  emerald:    '#059669',
  emeraldL:   '#D1FAE5',
  amber:      '#D97706',
  amberL:     '#FEF3C7',
  rose:       '#E11D48',
  roseL:      '#FFE4E6',
  sky:        '#0284C7',
  skyL:       '#E0F2FE',
  // Text
  text:       '#1C2B2A',
  textMid:    '#374151',
  textSoft:   '#6B7280',
  // Layout
  border:     '#E2E8F0',
  bg:         '#F8FFFE',
  card:       '#FFFFFF',
  white:      '#FFFFFF',
}

export const SOLO_NAV = [
  { id: 'dashboard', icon: '⊞',  label: 'Dashboard', path: '/dashboard' },
  { id: 'sales',     icon: '💰',  label: 'Sales',     path: '/sales'     },
  { id: 'expenses',  icon: '💸',  label: 'Expenses',  path: '/expenses'  },
  { id: 'inventory', icon: '📦',  label: 'Inventory', path: '/inventory' },
  { id: 'reports',   icon: '📊',  label: 'Reports',   path: '/reports'   },
  { id: 'insights',  icon: '✦',   label: 'AI Insights', path: '/insights' },
  { id: 'profile',   icon: '◎',   label: 'Profile',   path: '/profile'   },
]

// ─── Shared helpers (re-export so pages can import from SoloLayout) ────────────
export const fmt  = n => new Intl.NumberFormat('en-NP', { style: 'currency', currency: 'NPR', maximumFractionDigits: 0 }).format(n || 0)
export const fmtN = n => new Intl.NumberFormat('en-NP').format(n || 0)

// ─── Avatar ───────────────────────────────────────────────────────────────────
export function SoloAvi({ name, size = 36 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: `linear-gradient(135deg, ${SC.teal}, ${SC.tealMid})`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 800, fontSize: size * 0.38,
      fontFamily: "'DM Serif Display', serif",
    }}>
      {(name || 'S')[0].toUpperCase()}
    </div>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
export function SoloCard({ children, style = {}, hover = false, onClick }) {
  return (
    <div onClick={onClick}
      style={{
        background: SC.card, borderRadius: 16, border: `1px solid ${SC.border}`,
        boxShadow: '0 1px 6px rgba(13,148,136,.06)',
        ...(hover ? { transition: 'box-shadow .2s, transform .18s', cursor: 'pointer' } : {}),
        ...style,
      }}
      onMouseEnter={hover ? e => { e.currentTarget.style.boxShadow = `0 8px 28px rgba(13,148,136,.12)`; e.currentTarget.style.transform = 'translateY(-2px)' } : undefined}
      onMouseLeave={hover ? e => { e.currentTarget.style.boxShadow = '0 1px 6px rgba(13,148,136,.06)'; e.currentTarget.style.transform = '' } : undefined}
    >
      {children}
    </div>
  )
}

// ─── Section title ────────────────────────────────────────────────────────────
export function SoloSecTitle({ children, sub, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
      marginBottom: 18, flexWrap: 'wrap', gap: 8 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: SC.tealDeep,
          fontFamily: "'DM Serif Display', serif" }}>{children}</h2>
        {sub && <p style={{ margin: '3px 0 0', fontSize: 12, color: SC.textMid }}>{sub}</p>}
      </div>
      {action}
    </div>
  )
}

// ─── Loader ───────────────────────────────────────────────────────────────────
export function SoloLoader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 260, gap: 12 }}>
      <div style={{ width: 26, height: 26, borderRadius: '50%',
        border: `3px solid ${SC.tealLight}`, borderTop: `3px solid ${SC.teal}`,
        animation: 'soloSpin .7s linear infinite' }} />
      <style>{`@keyframes soloSpin{to{transform:rotate(360deg)}}`}</style>
      <span style={{ color: SC.tealDark, fontSize: 14, fontWeight: 600 }}>Loading…</span>
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────
export function SoloEmpty({ icon, title, sub, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 20px' }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>{icon}</div>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: SC.text,
        fontFamily: "'DM Serif Display', serif" }}>{title}</p>
      {sub && <p style={{ margin: '6px 0 14px', fontSize: 13, color: SC.textMid }}>{sub}</p>}
      {action}
    </div>
  )
}

// ─── Sidebar inner (shared by desktop fixed + mobile drawer) ─────────────────
function SidebarInner({ navigate, user }) {
  const path = window.location.pathname
  return (
    <>
      {/* Logo */}
      <div style={{ padding: '24px 18px 20px', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10, flexShrink: 0,
            background: `linear-gradient(135deg, ${SC.teal}, ${SC.tealMid})`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 800, color: '#fff', fontFamily: "'DM Serif Display', serif",
          }}>₱</div>
          <div>
            <p style={{ color: '#fff', fontWeight: 800, fontSize: 14, margin: 0,
              fontFamily: "'DM Serif Display', serif" }}>PocketProfit</p>
            <p style={{ color: 'rgba(255,255,255,.38)', fontSize: 10, margin: 0, fontWeight: 600,
              textTransform: 'uppercase', letterSpacing: 1 }}>Solo Entrepreneur</p>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, padding: '14px 10px', overflowY: 'auto' }}>
        <p style={{ color: 'rgba(255,255,255,.28)', fontSize: 9, fontWeight: 800,
          letterSpacing: 1.8, padding: '0 8px', marginBottom: 8, textTransform: 'uppercase' }}>
          Navigation
        </p>
        {SOLO_NAV.map(n => {
          const active = path === n.path || (n.id === 'dashboard' && path === '/dashboard')
          return (
            <button key={n.id} onClick={() => navigate(n.path)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 10, border: 'none', cursor: 'pointer',
                marginBottom: 2, textAlign: 'left', fontSize: 13, fontWeight: active ? 700 : 500,
                fontFamily: "'DM Sans', sans-serif", transition: 'background .15s, color .15s',
                background: active ? SC.sideAct : 'transparent',
                color:      active ? '#fff'      : 'rgba(255,255,255,.52)',
              }}
              onMouseEnter={e => { if (!active) { e.currentTarget.style.background = SC.sideHov; e.currentTarget.style.color = 'rgba(255,255,255,.85)' } }}
              onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,.52)' } }}
            >
              <span style={{ fontSize: 16, width: 22, textAlign: 'center', flexShrink: 0 }}>{n.icon}</span>
              {n.label}
              {active && (
                <span style={{ marginLeft: 'auto', width: 6, height: 6, borderRadius: '50%',
                  background: 'rgba(255,255,255,.7)', flexShrink: 0 }} />
              )}
            </button>
          )
        })}
      </nav>

      {/* User info at bottom */}
      <div style={{ padding: '12px 10px', borderTop: '1px solid rgba(255,255,255,.07)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
          borderRadius: 10, background: 'rgba(255,255,255,.06)' }}>
          <SoloAvi name={user?.name} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ color: '#fff', fontSize: 12, fontWeight: 700, margin: 0,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name || 'Entrepreneur'}
            </p>
            <p style={{ color: 'rgba(255,255,255,.38)', fontSize: 10, margin: 0,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.business_name || 'My Business'}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Global styles ────────────────────────────────────────────────────────────
function SoloStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=DM+Serif+Display:ital@0;1&display=swap');
      .sl-root *, .sl-root *::before, .sl-root *::after { box-sizing: border-box }
      .sl-root { font-family: 'DM Sans', sans-serif }
      .sl-fade  { animation: slFade .32s ease both }
      @keyframes slFade  { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:none } }
      @keyframes soloLayoutSpin { to { transform: rotate(360deg) } }
      ::-webkit-scrollbar       { width: 4px; height: 4px }
      ::-webkit-scrollbar-track { background: transparent }
      ::-webkit-scrollbar-thumb { background: ${SC.tealLight}; border-radius: 4px }

      /* Desktop: sidebar visible, main offset */
      .sl-sidebar { display: flex !important }
      .sl-main    { margin-left: 228px !important }
      .sl-mob-topbar { display: none !important }
      .sl-mob-nav    { display: none !important }

      /* Mobile / tablet: collapse sidebar */
      @media (max-width: 768px) {
        .sl-sidebar    { display: none !important }
        .sl-main       { margin-left: 0 !important }
        .sl-mob-topbar { display: flex !important }
        .sl-mob-nav    { display: flex !important }
      }
    `}</style>
  )
}

// ─── Main layout export ───────────────────────────────────────────────────────
export default function SoloLayout({ children, title }) {
  const { user } = useAuth()
  const navigate  = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const path = window.location.pathname

  return (
    <div className="sl-root" style={{ display: 'flex', minHeight: '100vh', background: SC.bg }}>
      <SoloStyles />

      {/* ── Desktop Sidebar (fixed) ── */}
      <aside className="sl-sidebar" style={{
        width: 228, background: SC.sidebar, flexDirection: 'column',
        position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 100,
        boxShadow: '4px 0 28px rgba(6,78,59,.32)',
      }}>
        <SidebarInner navigate={navigate} user={user} />
      </aside>

      {/* ── Mobile Drawer ── */}
      {drawerOpen && (
        <>
          <div onClick={() => setDrawerOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 200 }} />
          <aside style={{
            width: 256, background: SC.sidebar, display: 'flex', flexDirection: 'column',
            position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 201,
            boxShadow: '6px 0 40px rgba(0,0,0,.3)',
          }}>
            <SidebarInner navigate={p => { navigate(p); setDrawerOpen(false) }} user={user} />
          </aside>
        </>
      )}

      {/* ── Main content ── */}
      <main className="sl-main" style={{ flex: 1, minHeight: '100vh', paddingBottom: 80 }}>

        {/* Mobile top bar */}
        <div className="sl-mob-topbar" style={{
          background: SC.white, borderBottom: `1px solid ${SC.border}`,
          padding: '11px 16px', alignItems: 'center', justifyContent: 'space-between',
          position: 'sticky', top: 0, zIndex: 50,
          boxShadow: `0 2px 12px rgba(13,148,136,.08)`,
        }}>
          <button onClick={() => setDrawerOpen(true)}
            style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer',
              color: SC.tealDeep, lineHeight: 1 }}>☰</button>
          <span style={{ fontWeight: 800, color: SC.teal, fontSize: 16,
            fontFamily: "'DM Serif Display', serif" }}>
            {title || 'PocketProfit'}
          </span>
          <SoloAvi name={user?.name} size={32} />
        </div>

        {/* Page content */}
        <div style={{ padding: '24px 24px' }} className="sl-pad sl-fade">
          {children}
        </div>
      </main>

      {/* ── Mobile bottom nav ── */}
      <nav className="sl-mob-nav" style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        background: SC.white, borderTop: `1px solid ${SC.border}`, zIndex: 100,
        boxShadow: '0 -4px 20px rgba(13,148,136,.1)',
      }}>
        {SOLO_NAV.slice(0, 6).map(n => {
          const active = path === n.path
          return (
            <button key={n.id} onClick={() => navigate(n.path)}
              style={{
                flex: 1, padding: '7px 0 9px', border: 'none', background: 'none', cursor: 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                color: active ? SC.teal : SC.textSoft,
                borderTop: active ? `2.5px solid ${SC.teal}` : '2.5px solid transparent',
                transition: 'color .15s', fontFamily: "'DM Sans', sans-serif",
              }}>
              <span style={{ fontSize: 16 }}>{n.icon}</span>
              <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: .2 }}>{n.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}