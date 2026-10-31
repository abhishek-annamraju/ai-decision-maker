// Renders the /dummy story into the two LinkedIn files /dummy offers for download:
//   public/media/how-nex-decides.mp4            the video, 1920×1080, recorded as it plays
//   public/media/how-nex-decides-carousel.pdf   the carousel, one 1080×1350 page per slide
// Needs a running server (npm run build && npm start) and ffmpeg with libx264:
//   npm run export:dummy -- [http://localhost:3000]
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:3000';
const out = join(process.cwd(), 'public', 'media');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

// ------------------------------------------------------------------ the carousel
{
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  await page.goto(`${base}/dummy/carousel`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const slides = await page.locator('[data-slide]').count();
  const over = await page.$$eval('[data-slide] > div', (els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => e.parentElement.dataset.slide));
  if (over.length) throw new Error(`carousel: slide ${over.join(', ')} overflows its page`);
  const file = join(out, 'how-nex-decides-carousel.pdf');
  await page.pdf({ path: file, width: '1080px', height: '1350px', printBackground: true, preferCSSPageSize: true });
  const pages = (execFileSync('python3', ['-c', `import re,sys;print(len(re.findall(rb"/Type\\s*/Page[^s]", open(sys.argv[1],"rb").read())))`, file]) + '').trim();
  if (Number(pages) !== slides) throw new Error(`carousel: ${slides} slides but ${pages} PDF pages`);
  console.log(`carousel: ${slides} slides → ${file} (${Math.round(statSync(file).size / 1024)} KB)`);
  await page.close();
}

// ------------------------------------------------------------------ the video
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await page.goto(`${base}/dummy`, { waitUntil: 'networkidle' });
  // It starts playing on load: pause, go back to the very start, and hide what a viewer can't use.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Previous moment' }).click();
  await page.addStyleTag({
    content: `[role=group][aria-label=Playback], [data-story=downloads], header a[href="/"]:not(:has(.ladder-mark)) { display: none !important; }`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);

  const dir = mkdtempSync(join(tmpdir(), 'dummy-frames-'));
  const frames = [];
  const cdp = await page.context().newCDPSession(page);
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const f = join(dir, `${String(frames.length).padStart(6, '0')}.jpg`);
    writeFileSync(f, Buffer.from(data, 'base64'));
    frames.push({ f, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await page.waitForTimeout(600);
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
  await page.keyboard.press('Space');
  await page.locator('button[aria-label="Replay"]').waitFor({ state: 'attached', timeout: 240_000 });
  await page.waitForTimeout(1500);
  // The last frame: where to try it, over the finished chart.
  await page.evaluate((site) => {
    const el = document.createElement('div');
    el.setAttribute('style', 'position:fixed;inset:0;display:grid;place-items:center;background:var(--background);z-index:99;font-family:var(--font-display), serif;');
    el.innerHTML = `<div style="text-align:center;display:grid;gap:22px;justify-items:center"><span class="ladder-mark" style="width:56px;height:56px;border-radius:12px"></span><div style="font-size:52px;font-weight:600;color:var(--foreground)">Try it on your own idea</div><div style="font-size:36px;font-weight:600;color:var(--accent)">${site}</div></div>`;
    document.body.appendChild(el);
  }, 'ai-fitment-checker.vercel.app');
  await page.waitForTimeout(3500);
  await cdp.send('Page.stopScreencast');
  await page.close();

  // Each frame lasts until the next one arrived; ffmpeg turns that into a steady 30 fps.
  const list = frames.map((x, i) => `file '${x.f}'\nduration ${((frames[i + 1]?.t ?? x.t + 0.5) - x.t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).f}'\n`;
  writeFileSync(join(dir, 'list.txt'), list);
  const file = join(out, 'how-nex-decides.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-movflags', '+faststart', file]);
  const secs = frames.at(-1).t - frames[0].t;
  console.log(`video: ${frames.length} frames, ${Math.round(secs)} s → ${file} (${(statSync(file).size / 1e6).toFixed(1)} MB)`);
  rmSync(dir, { recursive: true, force: true });
}

await browser.close();
