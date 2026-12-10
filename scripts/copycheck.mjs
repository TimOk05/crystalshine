import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import dictionary from 'dictionary-en-gb';
import nspell from 'nspell';
import { chromium } from 'playwright';
import writeGood from 'write-good';

const port = process.env.CRYSTAL_COPY_PORT || '49374';
const server = spawn(process.execPath, ['scripts/serve.mjs'], {
  env: { ...process.env, PORT: port },
  stdio: ['ignore', 'pipe', 'inherit']
});
let browser;
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => { throw new Error('The review server exited.'); })
  ]);
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(`http://127.0.0.1:${port}/crystalshine/`);
  const text = await page.evaluate(() => {
    const content = [...document.querySelectorAll('h1,h2,h3,p,a,button,label,option,dt,dd,summary,figcaption,.preview-bar')]
      .map(element => {
        const clone = element.cloneNode(true);
        clone.querySelectorAll('input,textarea,select,script,style,[aria-hidden]').forEach(node => node.remove());
        clone.querySelectorAll('br,small').forEach(node => node.before(' '));
        return clone.textContent.trim().replace(/\s+/g, ' ');
      });
    const attributes = [...document.querySelectorAll('[placeholder],[alt],[aria-label]')]
      .flatMap(element => ['placeholder', 'alt', 'aria-label'].map(name => element.getAttribute(name) || ''));
    return [...new Set([...content, ...attributes].filter(Boolean))];
  });
  const spell = nspell(dictionary);
  const names = new Set(['crystalshine', 'crystalshine’s', 'whatsapp', 'instagram', 'faqs', 'sw', 'aa', 'uk', 'e', 'g']);
  const words = text.flatMap(line => line.replace(/\S+@\S+/g, '').match(/[A-Za-z]+(?:[’'][A-Za-z]+)?/g) || []);
  const spelling = [...new Set(words.filter(word => !names.has(word.toLowerCase()) && !spell.correct(word.replaceAll('’', "'"))))];
  const advisories = text.flatMap(line => writeGood(line).map(item => ({ line, message: item.reason })));
  const report = path.join(tmpdir(), 'crystalshine-qa');
  await mkdir(report, { recursive: true });
  await writeFile(path.join(report, 'copy-review.json'), JSON.stringify({ blocks: text.length, spelling, advisories }, null, 2));
  console.log(`Reviewed ${text.length} text blocks. Spelling flags: ${spelling.join(', ') || 'none'}. Style advisories: ${advisories.length}.`);
  if (spelling.length) process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
}
