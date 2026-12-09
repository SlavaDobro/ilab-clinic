// Minimal parser for Duplicator-style MySQL INSERT dumps -> arrays of rows
import fs from 'node:fs';

export function parseDump(file) {
  const s = fs.readFileSync(file, 'utf8');
  const rows = [];
  let i = 0;
  const n = s.length;
  const marker = 'VALUES';
  while (i < n) {
    const k = s.indexOf('INSERT', i);
    if (k < 0) break;
    const v = s.indexOf(marker, k);
    if (v < 0) break;
    i = v + marker.length;
    // parse tuples until ';' or next INSERT
    for (;;) {
      while (i < n && /[\s,]/.test(s[i])) i++;
      if (s[i] !== '(') break;
      i++;
      const row = [];
      for (;;) {
        while (s[i] === ' ' || s[i] === '\n' || s[i] === '\r') i++;
        if (s[i] === '"' || s[i] === "'") {
          const strOpen = i; const q = s[i++];
          let out = '';
          let start = i;
          for (;;) {
            if (i >= n) throw new Error('unterminated string opened at ' + strOpen + ' ' + JSON.stringify(s.slice(strOpen - 200, strOpen + 300)));
            const c = s[i];
            if (c === '\\') {
              out += s.slice(start, i);
              const e = s[i + 1];
              out += e === 'n' ? '\n' : e === 'r' ? '\r' : e === 't' ? '\t' : e === '0' ? '\0' : e;
              i += 2;
              start = i;
            } else if (c === q) {
              if (s[i + 1] === q) { out += s.slice(start, i) + q; i += 2; start = i; continue; }
              out += s.slice(start, i);
              i++;
              break;
            } else i++;
          }
          row.push(out);
        } else {
          let j = i;
          while (j < n && s[j] !== ',' && s[j] !== ')') j++;
          if (j >= n) throw new Error('unterminated token at ' + i);
          const tok = s.slice(i, j).trim();
          row.push(tok === 'NULL' ? null : tok);
          i = j;
        }
        while (s[i] === ' ') i++;
        if (s[i] === ',') { i++; continue; }
        if (s[i] === ')') { i++; break; }
        throw new Error('parse error at ' + i + ': ' + s.slice(i, i + 50));
      }
      rows.push(row);
    }
  }
  return rows;
}


