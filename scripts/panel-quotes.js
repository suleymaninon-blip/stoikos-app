// Stoa paneli için söz listesi: website/panel/quotes.json (id → TR metin + yazar).
// Panel statik bir sayfa, constants/content.ts'yi okuyamaz; build-site.sh bunu çalıştırır.
const fs = require('fs');
const path = require('path');
const os = require('os');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'constants/content.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'stoikos-')), 'content.js');
fs.writeFileSync(tmp, js);
const c = require(tmp);
const out = {};
for (const q of c.getQuotes('tr')) out[q.id] = { t: q.text, a: q.author };
const dest = path.join(root, 'website/panel/quotes.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out));
console.log(`panel/quotes.json: ${Object.keys(out).length} söz`);
