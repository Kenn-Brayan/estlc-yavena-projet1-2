// web-react/src/components/NavRail.jsx
// Barre de navigation latérale gauche style Instagram Web : raccourcis rapides, profil et menu Plus.
// Utilisé par App.jsx ; s'appuie sur Avatar, HeaderIcon et isDebugEnabled (logger.js).
import { useEffect, useState } from 'react';
import { Avatar, HeaderIcon } from './common.jsx';
import { ENCRYPTION_ENABLED } from '../crypto.js';
import { isDebugEnabled } from '../logger.js';

export function NavRail({
  user, connected, encryptionReady, unreadBroadcast, selectedKind,
  onSelectBroadcast, onNewChat, onNewGroup, onRefreshUsers, onOpenDebug, onLogout, send
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const debugEnabled = isDebugEnabled();

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeMenu = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setMenuOpen(false);
      if (event.type === 'pointerdown' && !event.target.closest('.nav-more-anchor')) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', closeMenu);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', closeMenu);
    };
  }, [menuOpen]);

  const encryptionLabel = ENCRYPTION_ENABLED
    ? (encryptionReady ? 'Chiffrement ECDH + AES-256 actif' : 'Échange ECDH en cours…')
    : 'Mode non chiffré';

  return (
    <nav className="nav-rail" aria-label="Navigation principale">
      <button type="button" className="nav-logo-btn" title="PNT Chat · Broadcast" onClick={onSelectBroadcast}>
        <span className="nav-logo-badge"><HeaderIcon type="logo" size={22} /></span>
      </button>

      <div className="nav-rail-items">
        <button
          type="button"
          className={`nav-rail-btn ${selectedKind === 'broadcast' ? 'active' : ''}`}
          title="Broadcast général"
          aria-label="Broadcast général"
          onClick={onSelectBroadcast}
        >
          <HeaderIcon type="broadcast" size={24} />
          {unreadBroadcast > 0 && <span className="nav-badge">{unreadBroadcast > 9 ? '9+' : unreadBroadcast}</span>}
        </button>

        <button
          type="button"
          className="nav-rail-btn"
          title="Nouveau message"
          aria-label="Nouveau message"
          onClick={onNewChat}
        >
          <HeaderIcon type="new-chat" size={23} />
        </button>

        <button
          type="button"
          className="nav-rail-btn"
          title="Nouveau groupe"
          aria-label="Nouveau groupe"
          onClick={onNewGroup}
        >
          <HeaderIcon type="new-group" size={24} />
        </button>

        <button
          type="button"
          className="nav-rail-btn"
          title="Actualiser les utilisateurs connectés"
          aria-label="Actualiser les utilisateurs connectés"
          onClick={onRefreshUsers}
        >
          <HeaderIcon type="refresh" size={22} />
        </button>

        {debugEnabled && (
          <button
            type="button"
            className="nav-rail-btn"
            title="Données brutes réseau"
            aria-label="Données brutes réseau"
            onClick={onOpenDebug}
          >
            <HeaderIcon type="debug" size={23} />
          </button>
        )}
      </div>

      <div className="nav-rail-bottom">
        <div className="nav-profile-pill" title={`${user} · ${connected ? 'En ligne' : 'Hors ligne'} · ${encryptionLabel}`}>
          <span className="avatar-wrap">
            <Avatar name={user} mini ring={connected} />
            <i className={`presence ${connected ? 'online' : ''}`} />
          </span>
        </div>

        <div className="nav-more-anchor">
          <button
            type="button"
            className={`nav-rail-btn ${menuOpen ? 'active' : ''}`}
            title="Plus d’options"
            aria-label="Plus d’options"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <HeaderIcon type="menu" size={24} />
          </button>

          {menuOpen && (
            <div className="nav-rail-popover" role="menu">
              <div className="nav-popover-head">
                <strong>{user}</strong>
                <span>{encryptionLabel}</span>
              </div>
              <button type="button" onClick={() => { send({ sender: user, action: 'session-save' }); setMenuOpen(false); }}>
                Sauvegarder la session
              </button>
              <button type="button" onClick={() => { send({ sender: user, action: 'session-download' }); setMenuOpen(false); }}>
                Télécharger la session
              </button>
              <button
                type="button"
                className="danger-item"
                onClick={() => {
                  setMenuOpen(false);
                  if (window.confirm('Supprimer votre session, vos groupes créés et leurs messages ?')) {
                    send({ sender: user, action: 'session-delete' });
                  }
                }}
              >
                Supprimer la session
              </button>
              {debugEnabled && (
                <button type="button" onClick={() => { onOpenDebug(); setMenuOpen(false); }}>
                  Données brutes
                </button>
              )}
              <div className="nav-popover-divider" />
              <button type="button" className="danger-item" onClick={() => { setMenuOpen(false); onLogout(); }}>
                Se déconnecter
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
