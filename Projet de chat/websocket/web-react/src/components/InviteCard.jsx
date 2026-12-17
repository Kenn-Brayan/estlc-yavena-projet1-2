// web-react/src/components/InviteCard.jsx
// Popover d'invitation d'un utilisateur connecté dans le groupe sélectionné.
// Utilisé par ChatWindow.jsx ; App.jsx fournit send/showToast via ChatWindow.
export function InviteCard({ selectedName, onlineUsers, currentUser, existingMembers = [], inviteTarget, setInviteTarget, onSubmit }) {
  const memberSet = new Set(existingMembers);
  const candidates = onlineUsers.filter((name) => name !== currentUser && !memberSet.has(name));

  return (
    <form className="invite-popover" onSubmit={onSubmit}>
      <label htmlFor="invite-target">Inviter dans {selectedName}</label>
      {candidates.length > 0 ? (
        <>
          <select id="invite-target" value={inviteTarget} onChange={(event) => setInviteTarget(event.target.value)} required>
            <option value="">Choisir un utilisateur connecté</option>
            {candidates.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <button className="button button-primary" disabled={!inviteTarget}>Envoyer l’invitation</button>
        </>
      ) : (
        <p className="invite-empty">Tous les utilisateurs connectés sont déjà membres.</p>
      )}
    </form>
  );
}
