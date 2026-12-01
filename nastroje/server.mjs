// Spustí webovou verzi hry v počítači (stejně jako na GitHub Pages).
// Spuštění: npm run nahled   → otevřete vypsanou adresu v prohlížeči. Ukončení: Ctrl+C.
import { startServer } from '../tests/pomocnik.mjs';
const s = await startServer();
console.log(`Hra:            ${s.url}/app/`);
console.log(`Náhled sportů:  ${s.url}/nahledy/sporty.html`);
console.log('Ukončení: Ctrl+C');
