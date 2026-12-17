// web-react/src/components/ChatList.jsx
// Liste des conversations façon Instagram Direct : avatar 56px, aperçu et point bleu non lu.
// Utilise Avatar/BroadcastIcon/EmptyState (common.jsx) et timeOf (utils.js).
import { Avatar, BroadcastIcon, EmptyState } from './common.jsx';
import { timeOf } from '../utils.js';

export function ChatList({ conversationItems, selected, unread, getLastMessage, onSelect, showBroadcastRow }) {
  const broadcastLast = getLastMessage('broadcast');
  const broadcastUnread = unread.broadcast || 0;

  return (
    <section className="conversation-section">
      <div className="conversation-list">
        {showBroadcastRow && (
          <button
            type="button"
            className={`conversation-row broadcast-row ${selected?.key === 'broadcast' ? 'active' : ''} ${broadcastUnread > 0 ? 'unread' : ''}`}
            onClick={() => onSelect({ kind: 'broadcast', name: 'Broadcast général', key: 'broadcast' })}
          >
            <span className="avatar-wrap">
              <BroadcastIcon size={56} />
            </span>
            <span className="conversation-copy">
              <span className="conversation-top">
                <strong>Broadcast</strong>
                {broadcastLast && <time>{timeOf(broadcastLast.timestamp)}</time>}
              </span>
              <span className="conversation-bottom">
                <span>{broadcastLast?.text || 'Canal général · Tous les connectés'}</span>
              </span>
            </span>
            {broadcastUnread > 0 && <span className="unread-dot" aria-label={`${broadcastUnread} non lus`} />}
          </button>
        )}

        {conversationItems.map((item) => {
          const last = getLastMessage(item.key);
          const unreadCount = unread[item.key] || 0;
          const fallbackPreview = item.kind === 'group'
            ? (item.isPrivate ? 'Groupe privé' : item.isMember ? 'Groupe public' : 'Appuyez pour rejoindre')
            : (item.online ? 'Actif maintenant' : 'Hors ligne');

          return (
            <button
              type="button"
              key={item.key}
              className={`conversation-row ${selected?.key === item.key ? 'active' : ''} ${unreadCount > 0 ? 'unread' : ''}`}
              onClick={() => onSelect(item)}
            >
              <span className="avatar-wrap">
                {item.kind === 'group' ? <Avatar name={item.name} group /> : <Avatar name={item.name} />}
                {item.kind === 'private' && <i className={`presence ${item.online ? 'online' : 'offline'}`} />}
              </span>
              <span className="conversation-copy">
                <span className="conversation-top">
                  <strong>{item.name}</strong>
                  {last && <time>{timeOf(last.timestamp)}</time>}
                </span>
                <span className="conversation-bottom">
                  <span>{last?.text || fallbackPreview}</span>
                </span>
              </span>
              {unreadCount > 0 && <span className="unread-dot" title={`${unreadCount} non lus`} aria-label={`${unreadCount} non lus`} />}
            </button>
          );
        })}

        {!conversationItems.length && !showBroadcastRow && (
          <EmptyState title="Aucune discussion" detail="Vos conversations apparaîtront ici." />
        )}
      </div>
    </section>
  );
}
