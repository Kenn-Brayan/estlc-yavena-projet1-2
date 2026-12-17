// web-react/src/components/NewChatModal.jsx
// Modal de sélection d'un utilisateur connecté pour démarrer une discussion privée.
// Utilise Avatar/EmptyState (common.jsx) ; App.jsx fournit onSelect.
import { useEffect, useRef, useState } from 'react';
import { Avatar, EmptyState } from './common.jsx';

export function NewChatModal({ open, onClose, onlineUsers, user, onlineSet, onSelect }) {
  const [newChatSearch, setNewChatSearch] = useState('');
  const fieldRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => fieldRef.current?.focus());
    const closeModal = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeModal);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeModal);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) setNewChatSearch('');
  }, [open]);

  if (!open) return null;

  const candidates = onlineUsers.filter((name) => name !== user && name.toLowerCase().includes(newChatSearch.trim().toLowerCase()));

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="group-modal new-chat-modal" role="dialog" aria-modal="true" aria-labelledby="new-chat-title">
        <header>
          <div>
            <span className="eyebrow">DIRECT</span>
            <h2 id="new-chat-title">Nouveau message</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Fermer" onClick={onClose}>✕</button>
        </header>
        <div className="modal-search-row">
          <span>À :</span>
          <input ref={fieldRef} id="new-chat-search" value={newChatSearch} onChange={(event) => setNewChatSearch(event.target.value)} placeholder="Rechercher…" aria-label="Rechercher un utilisateur" />
        </div>
        <div className="member-list">
          {candidates.map((name) => (
            <button
              type="button"
              key={name}
              className="member-option new-chat-option"
              onClick={() => {
                onClose();
                onSelect({ kind: 'private', name, key: `private:${name}`, online: onlineSet.has(name) });
              }}
            >
              <span className="avatar-wrap">
                <Avatar name={name} small />
                <i className={`presence ${onlineSet.has(name) ? 'online' : ''}`} />
              </span>
              <span>{name}</span>
            </button>
          ))}
          {!candidates.length && <EmptyState title="Aucun utilisateur" detail="Aucun utilisateur disponible." />}
        </div>
      </div>
    </div>
  );
}
