// web-react/src/components/common.jsx
// Petits composants UI réutilisés façon Instagram Web : Avatar, BroadcastIcon, HeaderIcon, EmptyState, ToastStack.
// Utilisés par Login, NavRail, Sidebar, ChatList, ChatWindow, GroupInfoDrawer et les modales.

const AVATAR_TONES = [
  ['#ffecd2', '#fcb69f', '#7c2d12'],
  ['#e0c3fc', '#8ec5fc', '#312e81'],
  ['#fdfbfb', '#ebedee', '#1f2937'],
  ['#d4fc79', '#96e6a1', '#14532d'],
  ['#fbc2eb', '#a6c1ee', '#4c1d95'],
  ['#fad0c4', '#ffd1ff', '#831843']
];

function getToneIndex(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % AVATAR_TONES.length;
}

export function Avatar({ name = '?', group = false, small = false, mini = false, large = false, ring = false }) {
  const [from, to, ink] = AVATAR_TONES[getToneIndex(name)];
  const sizeClass = large ? 'avatar-large' : mini ? 'avatar-mini' : small ? 'avatar-small' : '';
  const circle = (
    <span
      className={`avatar ${group ? 'avatar-group' : ''} ${sizeClass}`}
      style={!group ? { background: `linear-gradient(135deg, ${from}, ${to})`, color: ink } : undefined}
      aria-hidden="true"
    >
      {group ? (
        <svg viewBox="0 0 24 24" width={large ? 34 : mini ? 14 : small ? 18 : 22} height={large ? 34 : mini ? 14 : small ? 18 : 22} fill="none">
          <path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.5 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 19.5v-1.1A4.4 4.4 0 0 1 6.9 14h3.2a4.4 4.4 0 0 1 4.4 4.4v1.1M16.5 14.3a4 4 0 0 1 5 3.9v1.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );

  if (!ring) return circle;
  return <span className="avatar-ring">{circle}</span>;
}

export function BroadcastIcon({ size = 56 }) {
  return (
    <span className="broadcast-icon" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.48)} height={Math.round(size * 0.48)} fill="none">
        <path d="M21 4 10.5 14.5M21 4l-6.5 17-3.8-7.2L3.5 10 21 4Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function HeaderIcon({ type, size = 22 }) {
  switch (type) {
    case 'logo':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" strokeWidth="1.9" />
          <circle cx="12" cy="12" r="4.3" stroke="currentColor" strokeWidth="1.9" />
          <circle cx="17.3" cy="6.8" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'messages':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <path d="M21.5 3.8 10.8 14.5M21.5 3.8 14.8 20.7l-4-7.2-7.2-4 17.9-5.7Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'broadcast':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19a10 10 0 0 1 0-14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'new-chat':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <path d="M12 4H6a2.5 2.5 0 0 0-2.5 2.5v11A2.5 2.5 0 0 0 6 20h11a2.5 2.5 0 0 0 2.5-2.5V12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18.3 3.7a1.8 1.8 0 0 1 2.5 2.5l-8.9 8.9-3.3.8.8-3.3 8.9-8.9Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'new-group':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <path d="M8.5 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.8 20v-1.2A4.8 4.8 0 0 1 7.6 14h1.8a4.8 4.8 0 0 1 4.8 4.8V20M17.5 7.5v6M14.5 10.5h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'refresh':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <path d="M20 5v5h-5M4 19v-5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.3 9.2A7 7 0 0 1 19 8l1 2M17.7 14.8A7 7 0 0 1 5 16l-1-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'menu':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'info':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 11v5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="7.8" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'info-filled':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="currentColor" />
          <path d="M12 11v5.5" stroke="white" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="7.7" r="1.2" fill="white" />
        </svg>
      );
    case 'invite':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <circle cx="9.5" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 19.5v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M18.5 8v5M16 10.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'debug':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <path d="M8 9 4.5 12 8 15M16 9l3.5 3L16 15M13.2 7l-2.4 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 16 16" width={size} height={size} fill="none" aria-hidden="true">
          <rect x="3" y="7" width="10" height="7.5" rx="1.6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'search':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M16 16l4.2 4.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

export function EmptyState({ title, detail }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><HeaderIcon type="messages" size={24} /></span>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}

export function ToastStack({ toasts }) {
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.kind}`}>
          <i />
          <span>{toast.text}</span>
        </div>
      ))}
    </div>
  );
}
