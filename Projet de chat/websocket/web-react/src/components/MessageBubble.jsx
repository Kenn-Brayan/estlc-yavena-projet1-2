// web-react/src/components/MessageBubble.jsx
// Affiche une bulle de message façon Instagram Direct (avatar 28px à gauche pour les reçus, bulle dégradée pour les envoyés).
// Utilisé par ChatWindow.jsx ; Avatar vient de common.jsx et timeOf de utils.js.
import { Avatar } from './common.jsx';
import { timeOf } from '../utils.js';

export function MessageBubble({ message, user, onAcceptInvitation, onDeclineInvitation }) {
  const isSent = message.sender === user;
  const isInvitation = message.type === 'invitation';

  return (
    <div className={`message-row ${isSent ? 'sent' : 'received'}`}>
      {!isSent && (
        <span className="message-avatar">
          <Avatar name={message.sender} mini />
        </span>
      )}
      <article className={`message-bubble ${isSent ? 'sent' : 'received'} ${isInvitation ? 'invitation-bubble' : ''}`}>
        {(message.type === 'group' || message.type === 'broadcast') && !isSent && (
          <strong className="message-sender">{message.sender}</strong>
        )}
        {isInvitation && (
          <strong className="message-sender">{message.sender} vous invite</strong>
        )}
        <p>{message.text}</p>
        {isInvitation && message.pending && (
          <div className="invitation-actions">
            <button type="button" className="button button-primary" onClick={() => onAcceptInvitation(message)}>
              Rejoindre
            </button>
            <button type="button" className="button button-light" onClick={() => onDeclineInvitation(message)}>
              Refuser
            </button>
          </div>
        )}
        {isInvitation && message.declined && <small>Invitation refusée</small>}
        <time>{timeOf(message.timestamp)}</time>
      </article>
    </div>
  );
}
