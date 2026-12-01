// Tichý záznam chyb. Načítá se jako první, aby zachytil i chyby při spuštění.
// V Androidu se zapisuje do souboru Dokumenty/Ypsiland-chyby.txt (odkud ho rodič pošle vývojáři).
// Na iPhonu soubor zapsat nejde – záznam zůstane jen v úložišti hry.
// Nikdy nesmí sám způsobit chybu ani zastavit aplikaci.
(() => {
  'use strict';
  const KEY = 'vs.__errlog';
  const MAX = 200;
  const FILE = 'Ypsiland-chyby.txt';

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch { /* plné úložiště */ } }

  // soubor jde zapsat jen v aplikaci pro Android; na iPhonu a v prohlížeči zůstane záznam jen uvnitř hry
  const plugin = (name) => (window.Platforma ? Platforma.plugin(name) : null);

  let writing = Promise.resolve();
  // celý záznam se přepíše do souboru: nejdřív Dokumenty (Android 11+), jinak složka aplikace
  function writeFile(list) {
    const fs = plugin('Filesystem');
    if (!fs) return;
    const header = `YPSILAND – záznam chyb (${list.length})\n` +
      `Verze: ${(window.DATA && DATA.version) || '?'} · ${navigator.userAgent}\n\n`;
    const text = header + list.map((e) => `[${e.t}] ${e.where}: ${e.msg}${e.stack ? '\n    ' + e.stack.split('\n').slice(0, 4).join('\n    ') : ''}`).join('\n') + '\n';
    writing = writing.then(async () => {
      for (const directory of ['DOCUMENTS', 'EXTERNAL']) {
        try { await fs.writeFile({ path: FILE, data: text, directory, encoding: 'utf8', recursive: true }); return; } catch { /* zkusit další */ }
      }
    }).catch(() => {});
  }

  function record(where, err) {
    try {
      const e = err || {};
      const entry = {
        t: new Date().toISOString(),
        where,
        msg: String(e.message || e.reason || e).slice(0, 500),
        stack: e.stack ? String(e.stack).slice(0, 1500) : '',
        screen: (document.querySelector('.screen.active') || {}).id || '',
      };
      const list = load(); list.push(entry); save(list);
      writeFile(list);
    } catch { /* záznam chyb nesmí nic rozbít */ }
  }

  window.addEventListener('error', (ev) => record('chyba', ev.error || ev.message));
  window.addEventListener('unhandledrejection', (ev) => record('nedokončená akce', ev.reason));
  window.ErrorLog = { record, entries: load, FILE };
})();
