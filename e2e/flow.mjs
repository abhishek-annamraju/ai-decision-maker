// Browser test for the five steps: idea → sub-steps → questions → where AI fits → tech stack.
// Needs two servers:
//   AI_FIT_CHECK_FAKE_ANALYSIS=1 npm start -- -p 3000   (fixture mode, no model call)
//   npm start -- -p 3001                                 (no API key)
// Usage: node e2e/flow.mjs [fixtureUrl] [noKeyUrl] [screenshotDir]
import { createRequire } from 'node:module';

// Resolved via require so a globally installed Playwright works too.
const { chromium } = createRequire(import.meta.url)('playwright');
const fixture = process.argv[2] ?? 'http://localhost:3000';
const noKey = process.argv[3] ?? 'http://localhost:3001';
const shots = process.argv[4];
const errors = [];
const fail = (msg) => {
  console.error('FAIL:', msg);
  process.exit(1);
};
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
};

const browser = await chromium.launch();

for (const [tag, viewport] of [['desktop', { width: 1280, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  watch(page);
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${tag}-${name}.png`, fullPage: true });

  // 1. Idea
  await page.goto(fixture);
  await shot('0-home');
  await page.getByRole('button', { name: 'Check it' }).click();
  if (!(await page.locator('#idea-error').isVisible())) fail('empty idea should show an error');
  await page.getByRole('textbox', { name: /Tell your idea/ }).fill('Answer RFP and security questionnaires faster');
  await page.getByRole('button', { name: 'Check it' }).click();
  await page.waitForURL(/\/idea\?q=/);

  // 2. Sub-steps: drop one, add our own; the optional one starts unticked.
  const extra = page.getByRole('checkbox', { name: /Track which answers were reused/ });
  await extra.waitFor({ timeout: 15_000 });
  if (await extra.isChecked()) fail('optional sub-step should start unticked');
  await page.getByRole('checkbox', { name: /Receive the questionnaire/ }).uncheck();
  await page.getByRole('textbox', { name: 'Add a sub-step' }).fill('Summarise the buyer’s requirements');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByText('Added by you').waitFor();
  if (!(await page.getByText('Test data, not a live plan').isVisible())) fail('fixture notice missing');
  await shot('1-steps');
  await page.getByRole('button', { name: /Next: a few questions/ }).click();

  // 3. Questions written for the idea, with Nex's pick pre-selected; the answer cards start greyed.
  await page.getByText('How many RFPs and security questionnaires do you answer a month?').waitFor({ timeout: 15_000 });
  // On phones the summary is folded away; open it to watch the answers lock in.
  const fold = page.getByText('Summary so far');
  if (await fold.isVisible()) await fold.click();
  const cards = page.getByRole('region', { name: /Your answers/ });
  const count = () => cards.locator('h3 > span').innerText();
  if (!/^0 of 7$/.test(await count())) fail('answers should start empty');
  await shot('2-question');
  for (let i = 0; i < 10; i++) {
    const next = page.getByRole('button', { name: /^(Next|Find where AI fits)/ });
    await next.waitFor();
    if (i === 2) {
      // Choose something other than Nex's pick: a click confirms it and moves on by itself.
      await page.locator('fieldset label').filter({ hasNotText: 'Nex’s pick' }).first().click();
      await page.waitForTimeout(450);
      continue;
    }
    const last = /Find where AI fits/.test(await next.innerText());
    if (last) {
      await shot('2b-answered');
      if (!/^6 of 7$/.test(await count())) fail('answers should lock in as questions are answered');
    }
    await next.click();
    if (last) break;
  }

  // 4. Where AI fits, with a quick chat with Nex about one card.
  const toStack = page.getByRole('button', { name: /find me the tech stack/i });
  await toStack.waitFor({ timeout: 15_000 });
  if (!(await page.getByRole('heading', { name: /Summarise the buyer’s requirements/ }).isVisible())) fail('user-added step missing from the plan');
  if (await page.getByText('Receive the questionnaire').count()) fail('unticked step should not be planned');
  if (await page.getByRole('button', { name: /^Bids a month:/ }).count()) fail('the answer list should not show on the plan');
  await shot('3-plan');
  await page.getByRole('button', { name: 'Ask Nex' }).first().click();
  await page.getByRole('button', { name: 'Why this level?' }).first().click();
  await page.getByText(/Test reply 1, not a live answer/).waitFor({ timeout: 10_000 });
  await page.getByRole('textbox', { name: 'Ask Nex about this card' }).first().fill('Could a person do it instead?');
  await page.getByRole('button', { name: 'Send' }).first().click();
  await page.getByText(/Test reply 2, not a live answer/).waitFor({ timeout: 10_000 });
  await shot('3b-chat');
  await toStack.click();

  // 5. Tech stack
  await page.getByText('Estimated running cost').waitFor({ timeout: 15_000 });
  const total = await page.locator('#cost-title + p').innerText();
  if (!/\$\d/.test(total)) fail(`no total: ${total}`);
  const how = page.locator('details').filter({ hasText: 'runs a month ×' }).first();
  await how.locator('summary').click();
  await how.getByText(/runs a month ×/).waitFor();
  await shot('4-stack');
  if (!(await page.getByText('Why Review checklist in the bid tool?').isVisible())) fail('the non-AI step should have a tool too');
  await shot('4-stack');
  console.log(`${tag}: ${total.replace(/\s+/g, ' ')} · ${await page.getByText(/your budget/i).first().innerText()}`);

  // Going back shows the plan already paid for, without asking Nex again.
  await page.getByRole('button', { name: /Where AI fits/ }).first().click();
  await page.waitForTimeout(500);
  await shot('5-back');
  await toStack.waitFor({ timeout: 2_000 });
  await page.close();
}

const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
watch(phone);
await phone.goto(`${noKey}/idea?q=${encodeURIComponent('Answer RFP and security questionnaires faster')}`);
await phone.getByText(/live planning isn’t switched on/).waitFor({ timeout: 10_000 });
console.log('no key → friendly message');

await browser.close();
// The no-key 503 is expected; the browser logs it as a failed resource.
const real = errors.filter((e) => !/503/.test(e));
if (real.length) fail(real.join('\n'));
console.log('OK');
