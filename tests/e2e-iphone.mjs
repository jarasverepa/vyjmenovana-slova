// Stejné průchody hrou jako e2e.test.mjs (spouští se: npm run test:iphone), ale v enginu Safari (WebKit) s velikostí a označením iPhonu.
process.env.BROWSER = 'webkit';
await import('./e2e.test.mjs');
