// Browser test for "Tell your idea": types an idea, watches sub-features stream in, plays the mission
// Claude's analysis produced, and checks the no-key message. Needs two servers:
//   AI_FIT_CHECK_FAKE_ANALYSIS=1 npm start -- -p 3000   (fixture mode, no Claude call)
//   npm start -- -p 3001                                 (no API key)
// Usage: node e2e/idea.mjs [fixtureUrl] [noKeyUrl]
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const fixture = process.argv[2] ?? 'http://localhost:3000';
const noKey = process.argv[3] ?? 'http://localhost:3001';
const IDEA = 'Auto-match supplier invoices to purchase orders';
const errors = [];
const fail = (msg) => {
  console.error('FAIL:', msg);
  process.exit(1);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(fixture);
await page.getByRole('button', { name: 'Check it' }).click();
if (!(await page.locator('#idea-error').isVisible())) fail('empty idea should show an error');
await page.getByRole('textbox', { name: /Tell your idea/ }).fill(IDEA);
await page.getByRole('button', { name: 'Check it' }).click();
await page.waitForURL(/\/idea\?q=/);
await page.getByText('Read the invoice fields').waitFor({ timeout: 10_000 });
await page.getByRole('button', { name: 'Break it down' }).waitFor({ timeout: 15_000 });
if (!(await page.getByText('Test data, not a live plan').first().isVisible())) fail('fixture notice missing on the brief');
if (!(await page.getByText('Nex’s recommendation').first().isVisible())) fail('Nex’s recommendation missing on the brief');

await page.getByRole('button', { name: 'Break it down' }).click();
for (let i = 0; i < 6 && !(await page.getByRole('button', { name: 'Start the decisions' }).count()); i++) {
  await page.locator('fieldset button').first().click();
  const sw = page.getByRole('button', { name: /Switch to/ });
  if (await sw.count()) await sw.click();
  await page.getByRole('button', { name: /Next step|See the breakdown/ }).click();
}
await page.getByRole('button', { name: 'Start the decisions' }).click();
for (let i = 0; i < 12; i++) {
  const title = await page.getByRole('heading', { level: 2 }).first().innerText();
  if (/Every lever is set/.test(title)) {
    await page.getByRole('button', { name: 'See the debrief' }).click();
    break;
  }
  await page.getByRole('group', { name: 'Your options' }).locator('button:not([disabled])').first().click();
  const next = page.getByRole('button', { name: /Next card|Finish/ });
  const label = await next.innerText();
  await next.click();
  if (label === 'Finish') break;
}
await page.locator('.debrief').waitFor();
console.log('fixture idea → debrief:', await page.locator('.verdict').innerText());

const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
phone.on('pageerror', (e) => errors.push(e.message));
await phone.goto(`${noKey}/idea?q=${encodeURIComponent(IDEA)}`);
await phone.getByText(/live planning isn’t switched on/).waitFor({ timeout: 10_000 });
console.log('no key → friendly message with a link to the missions');

await browser.close();
if (errors.length) fail(errors.join('\n'));
console.log('OK');
