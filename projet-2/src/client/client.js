'use strict';
const { createConnection } = require('node:net');
const { readFile } = require('node:fs/promises');
const { createInterface } = require('node:readline');
const { createClientState } = require('./client_core');
const { createLineParser } = require('./framing');

// Rejoue une suite de messages NDJSON depuis un fichier local.
async function replayFile(filePath, whyCommands = ['why;gbroadcast;atelier']) {
  const raw = await readFile(filePath, 'utf8');
  const client = createClientState();
  const events = [];
  let queue = Promise.resolve();

  const parser = createLineParser(line => {
    queue = queue.then(async () => {
      const msg = JSON.parse(line);
      const res = await client.handleMessage(msg);
      events.push({ msg, res });
    });
  });

  parser.push(raw);
  parser.end();
  await queue;

  const answers = whyCommands.map(cmd => client.why(cmd));
  return { client, events, answers };
}

// Rejoue les messages poussés par le serveur de rejeu (node scenario.js --serve).
async function replayTcp({ host = '127.0.0.1', port = Number(process.env.PORT ?? 7012) } = {}) {
  const client = createClientState();
  const results = [];
  let queue = Promise.resolve();

  await new Promise((resolve, reject) => {
    const socket = createConnection(port, host);
    const parser = createLineParser(line => {
      queue = queue.then(async () => {
        const msg = JSON.parse(line);
        const res = await client.handleMessage(msg);
        results.push({ msg, res });
      });
    });

    socket.on('data', chunk => parser.push(chunk));
    socket.on('end', () => {
      parser.end();
      queue.then(resolve, reject);
    });
    socket.on('error', reject);
  });

  return { client, results };
}

// Client TCP interactif : exécute client-hello -> policy -> facts,
// se resynchronise automatiquement sur trou de révision, et répond localement à why.
function connectInteractive({
  sender = 'bob',
  group = 'atelier',
  host = '127.0.0.1',
  port = Number(process.env.PORT ?? 7012),
  onEvent,
} = {}) {
  const client = createClientState();
  const socket = createConnection(port, host);
  const waiters = [];
  let queue = Promise.resolve();

  function send(obj) {
    socket.write(`${JSON.stringify(obj)}\n`);
  }

  function waitFor(predicate) {
    return new Promise((resolve, reject) => {
      waiters.push({ predicate, resolve, reject });
    });
  }

  const parser = createLineParser(line => {
    queue = queue.then(async () => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      const res = await client.handleMessage(msg);

      // Si une resynchronisation est requise sur un événement, redemande facts.
      if (msg.action === 'event' && res.needResync && client.state.user) {
        send({ sender: client.state.user, action: 'facts', group: msg.group });
      }
      if (onEvent) onEvent(msg, res);

      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].predicate(msg, res)) {
          const [w] = waiters.splice(i, 1);
          w.resolve({ msg, res });
        }
      }
    });
  });

  socket.on('data', chunk => parser.push(chunk));
  socket.on('end', () => parser.end());
  socket.on('error', error => {
    for (const w of waiters.splice(0)) w.reject(error);
  });

  async function init() {
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('error', reject);
    });
    const helloP = waitFor(m => m.action === 'server-hello');
    send({ sender, action: 'client-hello' });
    await helloP;

    const policyP = waitFor(m => m.action === 'policy-ok');
    send({ sender, action: 'policy' });
    const policyRes = await policyP;
    if (!policyRes.res.ok) return policyRes.res;

    const factsP = waitFor(m => m.action === 'facts-ok' || m.action === 'facts-denied');
    send({ sender, action: 'facts', group });
    return (await factsP).res;
  }

  return {
    client,
    socket,
    send,
    waitFor,
    init,
    why: cmd => client.why(cmd),
    close() {
      client.close();
      socket.destroy();
    },
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf('--file');
  if (fileIdx !== -1 && args[fileIdx + 1]) {
    const { client, events, answers } = await replayFile(args[fileIdx + 1]);
    try {
      for (const { msg, res } of events) {
        console.log(`[${msg.action}] -> ${res.status}${res.message ? ' : ' + res.message : ''}`);
      }
      for (const a of answers) console.log(`${client.state.user}> ${a.output}`);
    } finally {
      client.close();
    }
    return;
  }

  if (args.includes('--replay')) {
    const { client, results } = await replayTcp();
    try {
      for (const { msg, res } of results) {
        console.log(`[${msg.action}] -> ${res.status}${res.message ? ' : ' + res.message : ''}`);
      }
      console.log(`${client.state.user}> ${client.why('why;gbroadcast;atelier').output}`);
    } finally {
      client.close();
    }
    return;
  }

  const sender = args[0] && !args[0].startsWith('-') ? args[0] : 'bob';
  const conn = connectInteractive({
    sender,
    onEvent: (msg, res) => {
      if (msg.action === 'event') {
        console.log(`\n[event #${msg.revision}] ${msg.type} -> ${res.status}${res.message ? ' : ' + res.message : ''}`);
      }
    },
  });
  const initRes = await conn.init();
  console.log(`Connecté en tant que ${sender} (${initRes.status}). Commandes: why;action;groupe[;dest] ou quit`);

  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: `${sender}> ` });
  rl.prompt();
  rl.on('line', line => {
    const trimmed = line.trim();
    if (trimmed === 'quit' || trimmed === 'exit') {
      rl.close();
      conn.close();
      return;
    }
    if (trimmed.startsWith('why;')) {
      console.log(conn.why(trimmed).output);
    } else if (trimmed) {
      try {
        conn.send(JSON.parse(trimmed));
      } catch {
        console.log('Saisissez why;action;groupe[;dest], du JSON valide, ou quit.');
      }
    }
    rl.prompt();
  });
}

if (require.main === module) {
  runCli().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { replayFile, replayTcp, connectInteractive };
