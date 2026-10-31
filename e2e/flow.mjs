// Browser test for the six steps: idea → sub-steps → questions → where AI fits → tech stack → report.
// Needs two servers:
//   AI_FIT_CHECK_FAKE_ANALYSIS=1 ADMIN_KEY=e2e-admin-key npm start -- -p 3000   (fixture mode, no model call)
//   npm start -- -p 3001                                 (no API key)
// Usage: node e2e/flow.mjs [fixtureUrl] [noKeyUrl] [screenshotDir]
import { createRequire } from 'node:module';

// Resolved via require so a globally installed Playwright works too.
const { chromium } = createRequire(import.meta.url)('playwright');
const fixture = process.argv[2] ?? 'http://localhost:3000';
const noKey = process.argv[3] ?? 'http://localhost:3001';
const shots = process.argv[4];
// The fixture server must run with this ADMIN_KEY for the admin checks.
const adminKey = process.env.ADMIN_KEY || 'e2e-admin-key';
const shotOf = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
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
  // Every checkpoint also checks the page never scrolls sideways.
  const shot = async (name) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) fail(`${tag} ${name}: the page is ${over}px wider than the screen`);
    if (shots) await page.screenshot({ path: `${shots}/${tag}-${name}.png`, fullPage: true });
  };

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

  // 4. Where AI fits: a grid of cards. Open one, chat with Nex, and apply the change Nex proposes.
  const toStack = page.getByRole('button', { name: /find me the tech stack/i });
  await toStack.waitFor({ timeout: 15_000 });
  const card = (name) => page.getByRole('button', { name: new RegExp(name) }).filter({ hasText: /Details|Close/ });
  if (!(await card('Summarise the buyer’s requirements').isVisible())) fail('user-added step missing from the plan');
  if (await page.getByText('Receive the questionnaire').count()) fail('unticked step should not be planned');
  if (await page.getByRole('button', { name: /^Bids a month:/ }).count()) fail('the answer list should not show on the plan');
  if (!(await page.getByText(/Nex weighed \d+ decision factors/).isVisible())) fail('step 4 should list the factors Nex weighed');
  await shot('3-plan');
  await card('Draft an answer per question').click();
  await page.locator('text=Nex recommends >> visible=true').first().waitFor();
  await page.getByRole('button', { name: 'Ask Nex' }).first().click();
  await page.getByRole('button', { name: 'Why this level?' }).first().click();
  await page.getByText(/Test reply 1, not a live answer/).waitFor({ timeout: 10_000 });
  await page.getByRole('textbox', { name: 'Ask Nex about this card' }).first().fill('Switch it to something else');
  await page.getByRole('button', { name: 'Send' }).first().click();
  await page.getByRole('button', { name: 'Apply change' }).waitFor({ timeout: 10_000 });
  await shot('3b-chat');
  await page.getByRole('button', { name: 'Apply change' }).click();
  await page.getByText(/Changed: Let a person do this step/).waitFor();
  // Going back to Nex's pick through the options is one click too.
  await page.locator('label:visible', { hasText: 'Nex recommends' }).first().click();
  if (await page.getByText(/Changed: Let a person do this step/).count()) fail('picking Nex’s level again should undo the change');
  await toStack.click();

  // 5. Tech stack: a grid of cards; open one and switch to another of its top options.
  await page.getByText('Estimated running cost').waitFor({ timeout: 15_000 });
  const total = () => page.locator('#cost-title + p').innerText();
  const before = await total();
  if (!/\$\d/.test(before)) fail(`no total: ${before}`);
  if (!(await page.locator('text=Review checklist in the bid tool >> visible=true').first().isVisible())) fail('the non-AI step should have a tool too');
  if (!(await page.getByRole('heading', { name: 'Compliance to plan for' }).isVisible())) fail('compliance should show on the tech stack');
  if (!(await page.locator('text=GDPR >> visible=true').first().isVisible())) fail('GDPR should be listed');
  await shot('4-stack');
  await card('Draft an answer per question').click();
  await page.locator('text=/runs a month ×/ >> visible=true').first().waitFor();
  // A private-network model carries its GPU endpoint as a fixed monthly cost.
  if (!(await page.locator('text=Private cloud network >> visible=true').first().isVisible())) fail('deployment tags missing');
  await page.locator('label:visible', { hasText: 'GPT-5 mini' }).first().click();
  await page.waitForFunction((b) => document.querySelector('#cost-title + p')?.textContent !== b, before);
  await shot('4b-stack-open');
  console.log(`${tag}: ${before.replace(/\s+/g, ' ')} → ${(await total()).replace(/\s+/g, ' ')} with GPT-5 mini · ${await page.getByText(/your budget/i).first().innerText()}`);

  // 6. The report: a verdict, the blueprint, the cost reveal, the factor treemap, trade-offs, risks and 30 days.
  await page.getByRole('button', { name: 'Generate the report' }).click();
  await page.getByRole('heading', { name: /strong fit for targeted AI/ }).waitFor({ timeout: 15_000 });
  for (const text of ['Pilot with safeguards', 'Your AI blueprint', 'Different price tag.', 'factors shaped this plan', 'Why this architecture wins', 'things to get right', 'Your first 30 days']) {
    if (!(await page.getByText(text).first().isVisible())) fail(`report is missing “${text}”`);
  }
  const saving = await page.getByText(/Nex’s plan saves/).innerText();
  if (!/saves \$[\d,.]+ a month \(\d+%\)/.test(saving)) fail(`no saving: ${saving}`);
  // The blueprint: pick another step and open its technical details.
  await page.getByRole('list', { name: 'Steps in the order the work flows' }).getByRole('button').filter({ hasText: 'Find past approved answers' }).click();
  await page.getByText('Technical details').click();
  await page.locator('text=Amazon Titan Text Embeddings V2 (Search model) >> visible=true').waitFor();
  // The treemap (or the ranked list on phones): pick a factor and see where it decided.
  await page.locator('[aria-label="Decision factors by influence"]:visible').getByRole('button').first().click();
  await page.getByText('Where it decided').waitFor();
  await shot('5-report');
  console.log(`${tag}: ${saving.split('.')[0]}`);

  // Going back shows the plan already paid for, without asking Nex again.
  await page.getByRole('button', { name: /Where AI fits/ }).first().click();
  await page.waitForTimeout(500);
  await shot('5-back');
  await toStack.waitFor({ timeout: 2_000 });
  await page.close();
}

// The guided demos (/deltek-demo and the universal /demo): every moment finds what it points at,
// clicks really click, and nothing scrolls sideways.
const DEMOS = [
  { path: '/deltek-demo', pick: 'q-audit', answer: 'On most of our work' },
  { path: '/demo', pick: 'q-residency', answer: 'Including the EU or UK' },
];
for (const demo of DEMOS)
for (const [tag, viewport] of [['desktop', { width: 1366, height: 820 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  watch(page);
  await page.goto(`${fixture}${demo.path}`);
  await page.getByRole('button', { name: 'Start the demo' }).click();
  await page.waitForTimeout(1500);
  if (Number(await page.getByRole('slider', { name: 'Seek' }).getAttribute('aria-valuenow')) < 1) fail('the demo should start playing');
  await page.getByRole('button', { name: 'Pause' }).click();
  const seen = [];
  let revisited = false;
  for (let k = 0; k < 60; k++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
    const marker = page.locator('[data-demo-scene]');
    if (await page.getByRole('button', { name: 'Replay' }).isVisible()) break;
    if (!(await marker.count())) continue;
    const [id, cue] = [await marker.getAttribute('data-demo-scene'), await marker.getAttribute('data-demo-cue')];
    if (cue === 'missing') fail(`${tag} ${demo.path}: “${id}” points at nothing`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) fail(`${tag} ${demo.path}: “${id}” is ${over}px wider than the screen`);
    seen.push(id);
    if (id === demo.pick && !revisited) {
      // Play past the moment the cursor lands: the click really picks the answer.
      await page.getByRole('button', { name: 'Play' }).click();
      const answer = page.locator('label', { hasText: demo.answer }).locator('input');
      let picked = false;
      for (let w = 0; w < 12 && !picked; w++) {
        await page.waitForTimeout(300);
        picked = await answer.isChecked();
      }
      await page.getByRole('button', { name: 'Pause' }).click();
      if (!picked) fail(`${tag} ${demo.path}: the click should pick the answer${seen.filter((x) => x === demo.pick).length > 1 ? ' on a second visit too' : ''}`);
      // Back to the moment before and forward again: the screen starts over and the click happens again.
      if (seen.filter((x) => x === demo.pick).length === 1) {
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowLeft');
        await page.waitForTimeout(300);
      } else revisited = true;
    }
  }
  if (seen.length < 25 || !seen.includes('rep-days')) fail(`${tag} ${demo.path}: only reached ${seen.join(', ')}`);
  console.log(`${tag}: ${demo.path} plays ${seen.length} moments, every target found`);
  await page.close();
}

// How Nex decides (/dummy): every moment points at a real part of the infographic, the decisions fill in, nothing overflows.
for (const [tag, viewport] of [['desktop', { width: 1366, height: 768 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  watch(page);
  await page.goto(`${fixture}/dummy`);
  // It plays straight away, on the chart itself: no cover, no step list, no title cards.
  await page.getByRole('button', { name: 'Pause' }).click({ timeout: 10_000 });
  if (await page.getByRole('button', { name: 'Start the demo' }).count()) fail('/dummy: should play without a cover');
  if (await page.getByRole('navigation', { name: 'Steps' }).count()) fail('/dummy: should have no step list');
  let moments = 0;
  for (let k = 0; k < 40; k++) {
    if (k) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
    const marker = page.locator('[data-demo-scene]');
    if (!(await marker.count())) fail(`${tag} /dummy: every moment should be on the chart`);
    if (!(await marker.count())) continue;
    const id = await marker.getAttribute('data-demo-scene');
    if ((await marker.getAttribute('data-demo-cue')) === 'missing') fail(`${tag} /dummy: “${id}” points at nothing`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) fail(`${tag} /dummy: “${id}” is ${over}px wider than the screen`);
    moments++;
    if (id === 'final' && (await page.getByText('Not decided yet').count())) fail('/dummy: every decision should be settled at the end');
    if (id === 'final') break;
  }
  if (moments < 13) fail(`${tag} /dummy: only ${moments} moments played`);
  console.log(`${tag}: /dummy plays ${moments} moments, every target found`);
  await page.close();
}

// /dummy's downloads: both links serve their files.
{
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  watch(page);
  await page.goto(`${fixture}/dummy`);
  for (const [name, type] of [['Video', 'video/mp4'], ['Video 4:5', 'video/mp4'], ['Carousel', 'application/pdf']]) {
    const href = await page.getByRole('link', { name: `Download the ${name} for LinkedIn`, exact: true }).getAttribute('href');
    const res = await page.request.get(`${fixture}${href}`);
    if (!res.ok() || !(res.headers()['content-type'] ?? '').startsWith(type)) fail(`/dummy: the ${name.toLowerCase()} download should serve ${type}`);
  }
  console.log('/dummy downloads: videos and carousel served');
  // Recording mode: a title card first, no controls or buttons, and Space still plays and pauses.
  await page.goto(`${fixture}/dummy?speed=2`);
  await page.getByText('Where does AI belong, and which AI?', { exact: true }).waitFor({ timeout: 10_000 });
  if (await page.getByRole('group', { name: 'Playback' }).isVisible()) fail('/dummy?speed=2: the controls should be hidden');
  if (await page.getByRole('link', { name: /Download the/ }).count()) fail('/dummy?speed=2: the download buttons should be hidden');
  if ((await page.locator('[data-demo-scene]').getAttribute('data-demo-scene')) !== 'title-card') fail('/dummy?speed=2: should open on the title card');
  console.log('/dummy?speed=2: recording mode opens on the title card, no controls');
  await page.close();
}

// The admin page: locked without the key; with it, the visits, the demo views and the ideas from this run.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(page);
  await page.goto(`${fixture}/admin`);
  const field = page.getByLabel('Enter the admin key');
  await field.waitFor({ timeout: 10_000 });
  await field.fill('not the key');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByText('Wrong key.').waitFor({ timeout: 5_000 });
  await field.fill(adminKey);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByRole('heading', { name: /^Ideas/ }).waitFor({ timeout: 10_000 });
  const ideas = page.getByRole('list', { name: 'Ideas', exact: true });
  if (!(await ideas.getByText('Answer RFP and security questionnaires faster').first().isVisible())) fail('admin should list the idea from this run');
  if (!(await ideas.getByText('Report').first().isVisible())) fail('the idea should have reached the report');
  await page.getByRole('heading', { name: /^Demo video/ }).waitFor();
  if (!(await page.getByRole('list', { name: 'Demo views' }).getByText('AI in project management').first().isVisible())) fail('admin should list the demo views');
  if (!(await page.getByRole('table', { name: 'Visitors by IP' }).isVisible())) fail('admin should list visitors by IP');
  await shotOf(page, 'admin');
  // Reloading keeps it open (the cookie); Lock closes it again.
  await page.reload();
  await page.getByRole('heading', { name: /^Ideas/ }).waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Lock' }).click();
  await field.waitFor();
  console.log('admin: locked without the key, opens with it, lists ideas, demo views and visitors');
  await page.close();
}

const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
watch(phone);
await phone.goto(`${noKey}/idea?q=${encodeURIComponent('Answer RFP and security questionnaires faster')}`);
await phone.getByText(/live planning isn’t switched on/).waitFor({ timeout: 10_000 });
console.log('no key → friendly message');

await browser.close();
// The no-key 503 and the admin check's deliberate wrong key (401) are expected; the browser logs them as failed resources.
const real = errors.filter((e) => !/503|401/.test(e));
if (real.length) fail(real.join('\n'));
console.log('OK');
