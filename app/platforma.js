// Rozdíly mezi platformami na jednom místě: Android (aplikace přes Capacitor),
// iPhone/iPad (webová aplikace na ploše) a obyčejný prohlížeč.
// Načítá se jako úplně první skript. Nikdy nesmí sám způsobit chybu.
(() => {
  'use strict';
  const safe = (fn, def) => { try { return fn(); } catch { return def; } };

  // Android: aplikace běží uvnitř Capacitoru a má nativní doplňky (soubory, tlačítko Zpět)
  const native = () => safe(() => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()), false);
  const plugin = (name) => safe(() => (native() && Capacitor.Plugins && Capacitor.Plugins[name]) || null, null);

  // iPhone/iPad (iPad se v novějších iOS hlásí jako Mac s dotykovou obrazovkou)
  const ios = safe(() => /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), false);
  // spuštěno z ikony na ploše (ne v okně prohlížeče)
  const standalone = safe(() => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, false);
  const kind = native() ? 'android' : ios ? 'ios' : 'web';

  safe(() => { document.documentElement.dataset.platform = kind; });

  // Webová verze: offline zásobník (service worker) a trvalé úložiště.
  // Ne v Androidu (soubory jsou přímo v aplikaci), ne v automatických testech (?test) a ne ze souboru.
  const isTest = safe(() => new URLSearchParams(location.search).has('test'), false);
  if (!native() && !isTest && /^https?:$/.test(location.protocol)) {
    safe(() => {
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('sw.js').catch((e) => window.ErrorLog && ErrorLog.record('offline režim', e));
        });
      }
      // požádat prohlížeč, ať data hry nemaže při nedostatku místa
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    });
  }

  window.Platforma = { native, plugin, ios, standalone, kind };
})();
