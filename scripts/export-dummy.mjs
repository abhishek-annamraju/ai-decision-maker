// Records the /dummy story into the two LinkedIn files /dummy offers for download:
//   public/media/how-nex-decides.mp4            the video, 1920×1080, recorded as it plays
//   public/media/how-nex-decides-carousel.pdf   the carousel: screenshots of the screen at its key
//                                               moments, one 1080×1350 page each
// Both are the real screen, with the playback controls and download buttons hidden.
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

/** The moments the carousel shows: the hook, the split into sub-parts, what each area decided (and the twist's question), the end. */
const SHOTS = ['hook', 'split', 'work-decisions', 'cost-parts', 'data-factors', 'data-decisions', 'risk-decisions', 'tech-decisions', 'people-decisions', 'final'];

/** Opens /dummy paused at its very start, with what a viewer can't use hidden. */
async function film(page) {
  await page.goto(`${base}/dummy`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Previous moment' }).click();
  await page.addStyleTag({
    content: `[role=group][aria-label=Playback], [data-story=downloads], header a[href="/"]:not(:has(.ladder-mark)) { display: none !important; }`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
}
/** Space plays and pauses, as long as no button has the focus. */
async function toggle(page) {
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
  await page.keyboard.press('Space');
}

const browser = await chromium.launch();

// ------------------------------------------------------------------ the carousel
{
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
  await film(page);
  const dir = mkdtempSync(join(tmpdir(), 'dummy-shots-'));
  const marker = page.locator('[data-demo-scene]');
  const shots = [];
  for (const id of SHOTS) {
    for (let k = 0; k < 30 && (await marker.getAttribute('data-demo-scene')) !== id; k++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(60);
    }
    if ((await marker.getAttribute('data-demo-scene')) !== id) throw new Error(`carousel: never reached “${id}”`);
    // Play the moment almost to its end, so the caption is complete and the cards have settled.
    const ms = Number(await marker.getAttribute('data-demo-ms'));
    await toggle(page);
    await page.waitForTimeout(ms - 500);
    await toggle(page);
    await page.waitForTimeout(300);
    if ((await marker.getAttribute('data-demo-scene')) !== id) throw new Error(`carousel: “${id}” ended before its screenshot`);
    const f = join(dir, `${String(shots.length + 1).padStart(2, '0')}.jpg`);
    await page.screenshot({ path: f, type: 'jpeg', quality: 90 });
    shots.push(f);
  }
  await page.close();
  // One screenshot per page, 1080×1350 points (2160×2700 pixels at 144 dpi).
  const file = join(out, 'how-nex-decides-carousel.pdf');
  execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;a=[Image.open(p).convert("RGB") for p in sys.argv[2:]];a[0].save(sys.argv[1],save_all=True,append_images=a[1:],resolution=144)', file, ...shots]);
  console.log(`carousel: ${shots.length} screenshots → ${file} (${Math.round(statSync(file).size / 1024)} KB)`);
  rmSync(dir, { recursive: true, force: true });
}

// ------------------------------------------------------------------ the video
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await film(page);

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
  await toggle(page);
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
