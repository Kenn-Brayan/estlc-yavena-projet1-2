// web-react/src/components/GroupInfoDrawer.jsx
// Panneau latéral « Détails » style Instagram Web : membres, rôle admin, modération, activité et sortie.
// Utilisé par App.jsx ; s'appuie sur Avatar et utils.js (timeOf).
import { useEffect, useMemo, useState } from 'react';
import { Avatar } from './common.jsx';
import { timeOf } from '../utils.js';

export function GroupInfoDrawer({
  open, onClose, group, details, events = [], user,
  onlineUsers, onlineSet, send, onOpenPrivateChat, onRefreshStates,
  leaveRequestId = 0
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [inviteTarget, setInviteTarget] = useState('');
  const [memberMenuFor, setMemberMenuFor] = useState('');
  const [activityOpen, setActivityOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [reason, setReason] = useState('');

  const owner = details?.owner || '';
  const members = details?.members || [];
  const banned = details?.banned || [];
  const isPrivate = details?.isPrivate ?? Boolean(group?.isPrivate);
  const isOwner = Boolean(owner && owner === user);

  useEffect(() => {
    setAddOpen(false);
    setInviteTarget('');
    setMemberMenuFor('');
    setConfirmState(null);
    setReason('');
    setActivityOpen(false);
  }, [group?.name, open]);

  useEffect(() => {
    if (leaveRequestId > 0 && open && group) {
      setMemberMenuFor('');
      setReason('');
      setConfirmState({ mode: 'leave', target: group.name });
    }
  }, [leaveRequestId, open, group]);

  useEffect(() => {
    if (!memberMenuFor) return undefined;
    const handleClose = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setMemberMenuFor('');
      if (event.type === 'pointerdown' && !event.target.closest('.member-menu-anchor')) setMemberMenuFor('');
    };
    document.addEventListener('pointerdown', handleClose);
    window.addEventListener('keydown', handleClose);
    return () => {
      document.removeEventListener('pointerdown', handleClose);
      window.removeEventListener('keydown', handleClose);
    };
  }, [memberMenuFor]);

  useEffect(() => {
    if (!confirmState) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setConfirmState(null);
        setReason('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState]);

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      if (a === owner) return -1;
      if (b === owner) return 1;
      if (a === user) return -1;
      if (b === user) return 1;
      return a.localeCompare(b, 'fr');
    });
  }, [members, owner, user]);

  const inviteCandidates = useMemo(() => {
    const memberSet = new Set(members);
    return onlineUsers.filter((name) => name !== user && !memberSet.has(name));
  }, [onlineUsers, members, user]);

  if (!open || !group) return null;

  const submitInvite = async (event) => {
    event.preventDefault();
    if (!inviteTarget) return;
    const ok = await send({ sender: user, group: group.name, dest: inviteTarget, action: 'invite' });
    if (ok) {
      setInviteTarget('');
      setAddOpen(false);
    }
  };

  const toggleActivity = () => {
    const next = !activityOpen;
    setActivityOpen(next);
    if (next) onRefreshStates?.();
  };

  const openConfirm = (mode, target) => {
    setMemberMenuFor('');
    setReason('');
    setConfirmState({ mode, target });
  };

  const handleConfirm = async (event) => {
    event.preventDefault();
    if (!confirmState) return;
    if (confirmState.mode === 'leave') {
      await send({ sender: user, group: group.name, action: 'leave' });
    } else if (confirmState.mode === 'kick' || confirmState.mode === 'ban') {
      await send({
        sender: user,
        group: group.name,
        dest: confirmState.target,
        reason: reason.trim(),
        action: confirmState.mode
      });
    }
    setConfirmState(null);
    setReason('');
  };

  const orderedEvents = [...events].reverse();

  return (
    <aside className="group-info-drawer" aria-label="Détails">
      <header className="group-info-header">
        <strong>Détails</strong>
        <button className="icon-button" type="button" aria-label="Fermer les détails" onClick={onClose}>✕</button>
      </header>

      <div className="group-info-scroll">
        <section className="group-info-section group-info-hero">
          <Avatar name={group.name} group large />
          <div>
            <h3>{group.name}</h3>
            <p className="group-info-subtitle">
              {isPrivate ? 'Groupe privé' : 'Groupe public'} · {members.length} {members.length > 1 ? 'membres' : 'membre'}
            </p>
            {owner && <span className="group-info-owner-line">Admin : <strong>{owner === user ? 'Vous' : owner}</strong></span>}
          </div>
        </section>

        <section className="group-info-section">
          <div className="group-info-section-head">
            <span>Membres</span>
            <button type="button" className="text-action-btn" onClick={() => setAddOpen((value) => !value)}>
              {addOpen ? 'Fermer' : 'Ajouter des personnes'}
            </button>
          </div>

          {addOpen && (
            <form className="add-member-form" onSubmit={submitInvite}>
              {inviteCandidates.length > 0 ? (
                <>
                  <select value={inviteTarget} onChange={(event) => setInviteTarget(event.target.value)} required>
                    <option value="">Choisir un utilisateur connecté</option>
                    {inviteCandidates.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  <button className="button button-primary" type="submit" disabled={!inviteTarget}>Inviter</button>
                </>
              ) : (
                <p className="group-info-muted">Tous les utilisateurs connectés sont déjà membres.</p>
              )}
            </form>
          )}

          <ul className="group-member-list">
            {sortedMembers.map((member) => {
              const isMemberOwner = member === owner;
              const isSelf = member === user;
              const isOnline = onlineSet.has(member);
              const menuOpen = memberMenuFor === member;

              return (
                <li key={member} className="group-member-row">
                  <span className="avatar-wrap">
                    <Avatar name={member} small />
                    <i className={`presence ${isOnline ? 'online' : ''}`} />
                  </span>
                  <div className="group-member-copy">
                    <strong>{isSelf ? `${member} (Vous)` : member}</strong>
                    <span>{isMemberOwner ? 'Admin' : (isOnline ? 'Actif maintenant' : 'Hors ligne')}</span>
                  </div>
                  {isMemberOwner && <span className="owner-badge">Admin</span>}
                  {!isSelf && (
                    <div className="member-menu-anchor">
                      <button
                        type="button"
                        className="member-chevron"
                        aria-label={`Actions pour ${member}`}
                        aria-expanded={menuOpen}
                        onClick={() => setMemberMenuFor(menuOpen ? '' : member)}
                      >
                        ···
                      </button>
                      {menuOpen && (
                        <div className="member-menu-popover">
                          <button type="button" onClick={() => { setMemberMenuFor(''); onOpenPrivateChat?.(member); }}>
                            Envoyer un message
                          </button>
                          {isOwner && !isMemberOwner && (
                            <>
                              <button type="button" onClick={() => openConfirm('kick', member)}>
                                Expulser du groupe
                              </button>
                              <button type="button" className="danger-item" onClick={() => openConfirm('ban', member)}>
                                Bannir du groupe
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {isOwner && banned.length > 0 && (
          <section className="group-info-section">
            <div className="group-info-section-head">
              <span>Utilisateurs bannis ({banned.length})</span>
            </div>
            <ul className="group-banned-list">
              {banned.map((item) => (
                <li key={item.username} className="group-banned-row">
                  <div className="group-banned-copy">
                    <strong>{item.username}</strong>
                    <span>{item.reason || 'Aucune raison'}</span>
                  </div>
                  <button
                    type="button"
                    className="text-action-btn"
                    onClick={() => send({ sender: user, group: group.name, dest: item.username, action: 'unban' })}
                  >
                    Débannir
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="group-info-section">
          <button type="button" className="activity-toggle" aria-expanded={activityOpen} onClick={toggleActivity}>
            <span>Activité du groupe</span>
            <span>{activityOpen ? '▴' : '▾'}</span>
          </button>
          {activityOpen && (
            <div className="group-activity-list">
              {orderedEvents.length === 0 ? (
                <p className="group-info-muted">Aucun événement enregistré.</p>
              ) : (
                orderedEvents.map((ev, index) => (
                  <div key={`${ev.timestamp || index}-${ev.event || index}`} className="group-activity-item">
                    <p>{ev.message}</p>
                    <time>{timeOf(ev.timestamp)}</time>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>

      <footer className="group-info-footer">
        <button type="button" className="leave-group-button" onClick={() => openConfirm('leave', group.name)}>
          Quitter la discussion
        </button>
      </footer>

      {confirmState && (
        <div className="modal-backdrop" onClick={() => { setConfirmState(null); setReason(''); }}>
          <form className="ig-confirm-dialog" onSubmit={handleConfirm} onClick={(event) => event.stopPropagation()}>
            <div className="ig-confirm-body">
              <h3>
                {confirmState.mode === 'kick' && `Expulser ${confirmState.target} ?`}
                {confirmState.mode === 'ban' && `Bannir ${confirmState.target} ?`}
                {confirmState.mode === 'leave' && `Quitter « ${confirmState.target} » ?`}
              </h3>
              <p>
                {confirmState.mode === 'kick' && `${confirmState.target} sera retiré du groupe mais pourra être réinvité ou rejoindre à nouveau un groupe public.`}
                {confirmState.mode === 'ban' && `${confirmState.target} sera retiré du groupe et ne pourra plus le rejoindre sans débannissement.`}
                {confirmState.mode === 'leave' && `Vous ne recevrez plus les messages de « ${confirmState.target} ».`}
              </p>
              {(confirmState.mode === 'kick' || confirmState.mode === 'ban') && (
                <input
                  id="moderation-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Motif (optionnel)"
                  autoFocus
                />
              )}
            </div>
            <div className="ig-confirm-actions">
              <button
                type="submit"
                className={confirmState.mode === 'kick' ? 'ig-confirm-primary' : 'ig-confirm-danger'}
              >
                {confirmState.mode === 'kick' && 'Expulser'}
                {confirmState.mode === 'ban' && 'Bannir'}
                {confirmState.mode === 'leave' && 'Quitter'}
              </button>
              <button type="button" onClick={() => { setConfirmState(null); setReason(''); }}>
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
