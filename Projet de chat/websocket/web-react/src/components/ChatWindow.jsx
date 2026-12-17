// web-react/src/components/ChatWindow.jsx
// Zone de conversation façon Instagram Direct : en-tête épuré, intro de profil, fil de bulles et composer pilule.
// Utilise MessageBubble.jsx, InviteCard.jsx, common.jsx (Avatar, BroadcastIcon, HeaderIcon).
import { useEffect, useRef, useState } from 'react';
import { Avatar, BroadcastIcon, HeaderIcon } from './common.jsx';
import { MessageBubble } from './MessageBubble.jsx';
import { InviteCard } from './InviteCard.jsx';

export function ChatWindow({
  reconnecting, selected, user, connected, currentMessages, onlineSet, onlineUsers,
  groupDetails, groupInfoOpen, onOpenGroupInfo, onNewChat,
  send, showToast, onBack
}) {
  const [draft, setDraft] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTarget, setInviteTarget] = useState('');
  const timelineRef = useRef(null);
  const composerRef = useRef(null);

  useEffect(() => {
    timelineRef.current?.scrollTo({ top: timelineRef.current.scrollHeight, behavior: 'smooth' });
  }, [currentMessages, selected]);

  useEffect(() => {
    setInviteOpen(false);
    setInviteTarget('');
    if (!selected) return;
    window.requestAnimationFrame(() => {
      composerRef.current?.focus();
      timelineRef.current?.scrollTo({ top: timelineRef.current.scrollHeight, behavior: 'smooth' });
    });
  }, [selected]);

  useEffect(() => {
    if (!inviteOpen) return undefined;
    const closeMenus = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setInviteOpen(false);
      if (event.type === 'pointerdown' && !event.target.closest('.invite-popover') && !event.target.closest('.invite-toggle')) {
        setInviteOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeMenus);
    window.addEventListener('keydown', closeMenus);
    return () => {
      document.removeEventListener('pointerdown', closeMenus);
      window.removeEventListener('keydown', closeMenus);
    };
  }, [inviteOpen]);

  const sendMessage = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selected) return;
    let payload;
    if (selected.kind === 'broadcast') payload = { sender: user, msg: text, action: 'client-broadcast' };
    else if (selected.kind === 'private') payload = { sender: user, dest: selected.name, msg: text, action: 'client-send' };
    else payload = { sender: user, group: selected.name, msg: text, action: 'gbroadcast' };
    if (send(payload)) setDraft('');
  };

  const acceptInvitation = (item) => send({ sender: user, group: item.group, action: 'join' });
  const declineInvitation = (item) => send({ sender: user, group: item.group, action: 'decline-invite' });
  const inviteToSelectedGroup = (event) => {
    event.preventDefault();
    if (selected?.kind !== 'group' || !inviteTarget) return;
    if (send({ sender: user, group: selected.name, dest: inviteTarget, action: 'invite' })) {
      showToast(`Invitation envoyée à ${inviteTarget}`, 'success');
      setInviteTarget('');
      setInviteOpen(false);
    }
  };

  const groupSubtitle = selected?.kind === 'group'
    ? (groupDetails?.members?.length
      ? `${groupDetails.members.length} ${groupDetails.members.length > 1 ? 'membres' : 'membre'} · ${selected.isPrivate ? 'Privé' : 'Public'}`
      : (selected.isPrivate ? 'Groupe privé' : 'Groupe public'))
    : '';

  return (
    <section className="chat-pane">
      {reconnecting && <div className="reconnect-banner">Connexion interrompue · Reconnexion…</div>}
      {selected ? (
        <>
          <header className="chat-header">
            <button type="button" className="icon-button back-button" aria-label="Retour aux discussions" onClick={onBack}>
              ‹
            </button>

            {selected.kind === 'group' ? (
              <button type="button" className="chat-header-trigger" onClick={onOpenGroupInfo} title="Afficher les détails du groupe">
                <Avatar name={selected.name} group small />
                <div className="chat-heading">
                  <strong>{selected.name}</strong>
                  <span>{groupSubtitle}</span>
                </div>
              </button>
            ) : (
              <div className="chat-header-static">
                <span className="avatar-wrap">
                  {selected.kind === 'broadcast' ? <BroadcastIcon size={44} /> : <Avatar name={selected.name} small />}
                  {selected.kind === 'private' && <i className={`presence ${onlineSet.has(selected.name) ? 'online' : ''}`} />}
                </span>
                <div className="chat-heading">
                  <strong>{selected.name}</strong>
                  <span>
                    {selected.kind === 'broadcast'
                      ? 'Canal général · Tous les connectés'
                      : (onlineSet.has(selected.name) ? 'Actif maintenant' : 'Hors ligne')}
                  </span>
                </div>
              </div>
            )}

            {selected.kind === 'group' && (
              <div className="chat-header-actions">
                <button
                  type="button"
                  className="icon-button invite-toggle"
                  aria-label="Inviter un membre"
                  title="Inviter un membre"
                  onClick={() => setInviteOpen((open) => !open)}
                >
                  <HeaderIcon type="invite" size={22} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Détails de la discussion"
                  title="Détails de la discussion"
                  aria-expanded={Boolean(groupInfoOpen)}
                  onClick={onOpenGroupInfo}
                >
                  <HeaderIcon type={groupInfoOpen ? 'info-filled' : 'info'} size={22} />
                </button>
              </div>
            )}
          </header>

          {inviteOpen && selected.kind === 'group' && (
            <InviteCard
              selectedName={selected.name}
              onlineUsers={onlineUsers}
              currentUser={user}
              existingMembers={groupDetails?.members || []}
              inviteTarget={inviteTarget}
              setInviteTarget={setInviteTarget}
              onSubmit={inviteToSelectedGroup}
            />
          )}

          <div className="message-list" ref={timelineRef} aria-live="polite">
            <div className="thread-intro">
              {selected.kind === 'broadcast' ? (
                <BroadcastIcon size={76} />
              ) : (
                <Avatar name={selected.name} group={selected.kind === 'group'} large />
              )}
              <h3>{selected.name}</h3>
              <p>
                {selected.kind === 'broadcast' && 'Canal de diffusion visible par tous les utilisateurs connectés.'}
                {selected.kind === 'private' && (onlineSet.has(selected.name) ? 'Actif maintenant sur PNT Chat' : 'Conversation privée chiffrée')}
                {selected.kind === 'group' && (groupSubtitle || 'Discussion de groupe')}
              </p>
              {selected.kind === 'group' && (
                <button type="button" className="button button-light thread-intro-btn" onClick={onOpenGroupInfo}>
                  Voir les détails
                </button>
              )}
            </div>

            {currentMessages.map((message) => (
              message.type === 'system'
                ? <div key={message.id} className="system-message"><span>{message.text}</span></div>
                : <MessageBubble key={message.id} message={message} user={user} onAcceptInvitation={acceptInvitation} onDeclineInvitation={declineInvitation} />
            ))}
          </div>

          <form className="composer-wrap" onSubmit={sendMessage}>
            <div className="composer-pill">
              <input
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={
                  selected.kind === 'broadcast'
                    ? 'Écrire à tout le monde…'
                    : selected.kind === 'group'
                      ? `Envoyer un message dans ${selected.name}…`
                      : `Votre message…`
                }
                disabled={!connected}
              />
              <button className="composer-send-link" type="submit" disabled={!connected || !draft.trim()}>
                Envoyer
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="empty-chat">
          <span className="empty-ig-circle" aria-hidden="true">
            <HeaderIcon type="messages" size={42} />
          </span>
          <h2>Vos messages</h2>
          <p>Envoyez des messages privés, créez des groupes ou discutez en direct.</p>
          <button type="button" className="button button-primary" onClick={onNewChat}>
            Envoyer un message
          </button>
        </div>
      )}
    </section>
  );
}
