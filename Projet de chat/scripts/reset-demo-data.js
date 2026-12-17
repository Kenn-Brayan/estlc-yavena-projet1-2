// Réinitialise la base locale pour une démonstration propre de PNT Chat.
const path = require('path');
const bcrypt = require(require.resolve('bcrypt', { paths: [path.join(__dirname, '../websocket/server')] }));
const ChatDB = require('../websocket/server/db');

const DEFAULT_DEMO_USERS = ['Alice', 'Brian', 'Michel'];
const DEFAULT_DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'demo1234';

async function resetDemoData({ dbPath, password = DEFAULT_DEMO_PASSWORD, users = DEFAULT_DEMO_USERS } = {}) {
  const db = new ChatDB(dbPath);
  await db.init();

  try {
    for (const table of ['messages', 'groups', 'group_members', 'group_invitations', 'group_banned', 'group_events', 'sessions', 'users']) {
      await db.run(`DELETE FROM ${table}`);
    }

    for (const username of users) {
      const passwordHash = await bcrypt.hash(password, 12);
      await db.registerUser(username, passwordHash);
    }
  } finally {
    await db.close();
  }

  return { users, password };
}

if (require.main === module) {
  resetDemoData()
    .then(({ users, password }) => {
      console.log(`Base réinitialisée. Utilisateurs de démonstration : ${users.join(', ')} (mot de passe : ${password}).`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}

module.exports = { resetDemoData, DEFAULT_DEMO_USERS, DEFAULT_DEMO_PASSWORD };
