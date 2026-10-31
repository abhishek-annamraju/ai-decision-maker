// Records the /dummy story into the LinkedIn files /dummy offers for download:
//   public/media/how-nex-decides.mp4            the video, 1920×1080, recorded as it plays at /dummy?speed=2
//   public/media/how-nex-decides-portrait.mp4   the same at 1080×1350 (4:5), with larger text, for phones
//   public/media/how-nex-decides-carousel.pdf   the carousel: screenshots of the screen at its key
//                                               moments, one 1080×1350 page each
// All are the real screen, with the playback controls and download buttons hidden.
// Needs a running server (npm run build && npm start) and ffmpeg with libx264:
//   npm run export:dummy -- [http://localhost:3000]
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:3000';
/** The videos play at this speed: about 75 seconds from title card to end card (see storyBeats). */
const SPEED = 2;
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

// ------------------------------------------------------------------ the videos
/**
 * Records /dummy?speed=SPEED, its recording mode (title card, the story, end card; no controls), from
 * the first frame to the last. The frame is the viewport at `scale`: a narrower viewport scaled up
 * makes the text larger in the picture, which is how the portrait version reads well on phones.
 */
async function record({ width, height, scale, name }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.goto(`${base}/dummy?speed=${SPEED}`, { waitUntil: 'networkidle' });
  // It starts playing on load: pause, and go back to the very start.
  await toggle(page);
  await page.keyboard.press('ArrowLeft');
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
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
  await page.waitForTimeout(100);
  await toggle(page);
  const start = Date.now();
  await page.locator('button[aria-label="Replay"]').waitFor({ state: 'attached', timeout: 240_000 });
  const played = (Date.now() - start) / 1000;
  await cdp.send('Page.stopScreencast');
  await page.close();

  // Each frame lasts until the next one arrived; ffmpeg turns that into a steady 30 fps.
  const list = frames.map((x, i) => `file '${x.f}'\nduration ${((frames[i + 1]?.t ?? x.t + 0.1) - x.t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).f}'\n`;
  writeFileSync(join(dir, 'list.txt'), list);
  const file = join(out, name);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', `fps=30,scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-movflags', '+faststart', file]);
  const secs = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());
  console.log(`video ${w}×${h}: played ${played.toFixed(1)} s, file ${secs.toFixed(1)} s → ${file} (${(statSync(file).size / 1e6).toFixed(1)} MB)`);
  rmSync(dir, { recursive: true, force: true });
}

await record({ width: 1280, height: 720, scale: 1.5, name: 'how-nex-decides.mp4' });
await record({ width: 864, height: 1080, scale: 1.25, name: 'how-nex-decides-portrait.mp4' });

await browser.close();
