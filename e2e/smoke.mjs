// Browser smoke test: plays missions end to end and fails on console errors.
// Usage: node e2e/smoke.mjs [baseUrl] [screenshotDir]   (run `npm run build && npm start` first)
import { createRequire } from 'node:module';

// Resolved via require so a globally installed Playwright works too.
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] ?? 'http://localhost:3000/';
const shots = process.argv[3];
const errors = [];

async function play(page, missionTitle, tierPicks, cardPicks, tag) {
  await page.goto(base);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-0-home.png`, fullPage: true });
  await page.getByRole('link', { name: new RegExp(missionTitle, 'i') }).click();
  await page.getByRole('button', { name: 'Break it down' }).click();

  for (const tier of tierPicks) {
    await page.getByRole('button', { name: new RegExp(`^${tier}`) }).click();
    const next = page.getByRole('button', { name: /Next step|See the breakdown/ });
    await next.waitFor();
    if (shots && tier === tierPicks[1]) await page.screenshot({ path: `${shots}/${tag}-1-step.png`, fullPage: true });
    await next.click();
  }
  if (shots) await page.screenshot({ path: `${shots}/${tag}-2-summary.png`, fullPage: true });
  await page.getByRole('button', { name: 'Start the decisions' }).click();

  for (let i = 0; i < 12; i++) {
    const title = await page.getByRole('heading', { level: 2 }).first().innerText();
    if (/Every lever is set/.test(title)) {
      await page.getByRole('button', { name: 'See the debrief' }).click();
      break;
    }
    const options = page.getByRole('group', { name: 'Your options' }).locator('button:not([disabled])');
    const pick = cardPicks[i];
    const target = pick ? options.filter({ hasText: pick }).first() : options.first();
    await target.click();
    await page.getByText('What this changed').or(page.getByText('No change to the meters')).waitFor();
    if (shots && i === 1) await page.screenshot({ path: `${shots}/${tag}-3-card.png`, fullPage: true });
    const btn = page.getByRole('button', { name: /Next card|Finish/ });
    const label = await btn.innerText();
    await btn.click();
    if (label === 'Finish') break;
  }
  await page.locator('.debrief').waitFor();
  if (shots) await page.screenshot({ path: `${shots}/${tag}-4-debrief.png`, fullPage: true });
  return page.locator('.verdict').innerText();
}

const browser = await chromium.launch();
for (const [tag, viewport] of [['desktop', { width: 1280, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  const rfp = await play(
    page,
    'RFP',
    ['Automation workflow', 'Specialist ML', 'LLM', 'No AI', 'Automation workflow'],
    ['CUI', 'Government cloud', 'US-only', 'Mid-size', 'cites', 'test set', 'Pilot'],
    `${tag}-rfp`,
  );
  const commission = await play(page, 'commission', ['Automation workflow', 'LLM', 'No AI', 'Automation workflow', 'No AI'], [], `${tag}-commission`);
  console.log(tag, '| RFP:', rfp, '| Commission (LLM on the rules):', commission);
  await page.close();
}
await browser.close();
if (errors.length) {
  console.error('Console errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('OK: no console errors');
