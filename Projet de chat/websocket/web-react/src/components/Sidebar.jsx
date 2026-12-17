// web-react/src/components/Sidebar.jsx
// Boîte de réception Instagram Direct : en-tête compte, recherche, notes/groupes, onglets et liste.
// Utilise ChatList.jsx, common.jsx (Avatar, HeaderIcon) et crypto.js.
import { useEffect, useState } from 'react';
import { Avatar, HeaderIcon } from './common.jsx';
import { ChatList } from './ChatList.jsx';
import { ENCRYPTION_ENABLED } from '../crypto.js';
import { isDebugEnabled } from '../logger.js';

export function Sidebar({
  user, connected, encryptionReady, groups, onlineUsers, send, selected, unread,
  conversationItems, getLastMessage, onSelectConversation, onNewChat, onNewGroup,
  onOpenDebug, onLogout, search, setSearch, activeFilter, setActiveFilter
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const debugEnabled = isDebugEnabled();

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const closeMenu = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setMobileMenuOpen(false);
      if (event.type === 'pointerdown' && !event.target.closest('.mobile-inbox-menu')) setMobileMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', closeMenu);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', closeMenu);
    };
  }, [mobileMenuOpen]);

  const visibleGroups = groups.filter((group) => !group.is_private || group.isMember);

  return (
    <aside className="sidebar ig-inbox">
      <header className="sidebar-header">
        <div className="inbox-account">
          <strong>{user}</strong>
          <span
            className={`encryption-badge ${ENCRYPTION_ENABLED && encryptionReady ? 'encrypted' : 'unencrypted'}`}
            title={ENCRYPTION_ENABLED ? (encryptionReady ? 'Chiffrement ECDH + AES-256 actif' : 'Échange ECDH en cours…') : 'Mode non chiffré'}
          >
            <HeaderIcon type="lock" size={12} />
            {ENCRYPTION_ENABLED ? (encryptionReady ? (debugEnabled ? 'AES-256' : 'Chiffré') : 'ECDH…') : 'En clair'}
          </span>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Nouveau message"
            title="Nouveau message"
            onClick={onNewChat}
          >
            <HeaderIcon type="new-chat" size={22} />
          </button>

          <div className="menu-anchor mobile-inbox-menu">
            <button
              type="button"
              className="icon-button mobile-only-btn"
              aria-label="Menu compte"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <HeaderIcon type="menu" size={21} />
            </button>
            {mobileMenuOpen && (
              <div className="menu-popover">
                <button type="button" onClick={() => { send({ sender: user, action: 'client-list-clients' }); setMobileMenuOpen(false); }}>
                  Actualiser les connectés
                </button>
                <button type="button" onClick={() => { send({ sender: user, action: 'session-save' }); setMobileMenuOpen(false); }}>
                  Sauvegarder la session
                </button>
                <button type="button" onClick={() => { send({ sender: user, action: 'session-download' }); setMobileMenuOpen(false); }}>
                  Télécharger la session
                </button>
                <button
                  type="button"
                  className="danger-item"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (window.confirm('Supprimer votre session, vos groupes créés et leurs messages ?')) {
                      send({ sender: user, action: 'session-delete' });
                    }
                  }}
                >
                  Supprimer la session
                </button>
                {debugEnabled && (
                  <button type="button" onClick={() => { onOpenDebug(); setMobileMenuOpen(false); }}>
                    Données brutes
                  </button>
                )}
                <button type="button" className="danger-item" onClick={() => { setMobileMenuOpen(false); onLogout(); }}>
                  Se déconnecter
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <label className="search-box">
        <HeaderIcon type="search" size={16} />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher"
          aria-label="Rechercher une conversation"
        />
      </label>

      <section className="ig-notes-strip" aria-label="Groupes rapides">
        <div className="group-bubbles">
          <button type="button" className="group-bubble create-note-bubble" title="Créer un groupe" onClick={onNewGroup}>
            <span className="note-add-circle">+</span>
            <span>Groupe</span>
          </button>
          {visibleGroups.map((group) => (
            <button
              type="button"
              key={group.name}
              className={`group-bubble ${selected?.key === `group:${group.name}` ? 'active' : ''}`}
              title={group.name}
              onClick={() => onSelectConversation({
                kind: 'group',
                name: group.name,
                key: `group:${group.name}`,
                isPrivate: Boolean(group.is_private),
                isMember: Boolean(group.isMember)
              })}
            >
              <Avatar name={group.name} group ring={Boolean(group.isMember)} />
              <span>{group.name}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="inbox-section-head">
        <h2>Messages</h2>
        <span className="online-summary">
          <i className={connected ? 'online' : ''} />
          {onlineUsers.length} {onlineUsers.length > 1 ? 'en ligne' : 'en ligne'}
        </span>
      </div>

      <div className="ig-tabs" role="tablist" aria-label="Filtres de discussions">
        {['Tous', 'Non lus', 'Privés', 'Groupes'].map((filter) => (
          <button
            key={filter}
            type="button"
            role="tab"
            aria-selected={activeFilter === filter}
            className={activeFilter === filter ? 'active' : ''}
            onClick={() => setActiveFilter(filter)}
          >
            {filter}
          </button>
        ))}
      </div>

      <ChatList
        conversationItems={conversationItems}
        selected={selected}
        unread={unread}
        getLastMessage={getLastMessage}
        onSelect={onSelectConversation}
        showBroadcastRow={activeFilter !== 'Groupes' && activeFilter !== 'Privés' && (activeFilter !== 'Non lus' || (unread.broadcast || 0) > 0)}
      />
    </aside>
  );
}
