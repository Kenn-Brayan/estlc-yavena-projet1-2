'use strict';

// Découpe un flux NDJSON (TCP ou fichier) même si une ligne est coupée
// en plusieurs morceaux ou si plusieurs messages arrivent d'un seul coup.
function createLineParser(onLine) {
  let buffer = '';

  return {
    push(chunk) {
      buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      while (true) {
        const idx = buffer.indexOf('\n');
        if (idx === -1) break;
        const line = buffer.slice(0, idx).replace(/\r$/, '');
        buffer = buffer.slice(idx + 1);
        if (line.trim()) {
          onLine(line);
        }
      }
    },
    end() {
      const rest = buffer.replace(/\r$/, '').trim();
      buffer = '';
      if (rest) {
        onLine(rest);
      }
    },
  };
}

module.exports = { createLineParser };
