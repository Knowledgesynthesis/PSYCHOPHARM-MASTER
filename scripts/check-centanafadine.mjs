import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.argv[2]);
const scope = 'ages 6 years and older and weighing at least 20 kg';
const effective = 'U.S. Schedule III effective October 30, 2026';
const sources = [
  'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/218145s000lbl.pdf',
  'https://www.govinfo.gov/content/pkg/FR-2026-10-30/html/2026-22208.htm',
];
const browser = await chromium.launch();
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const visible = async (locator, pattern) => {
      const match = locator.filter({ hasText: pattern }).first();
      await match.waitFor({ state: 'visible' });
    };
    const load = async (path) => {
      const response = await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded', timeout: 15_000 });
      assert.equal(response?.ok(), true, path + ' returned an unsuccessful HTTP status');
      await page.getByText(/Centanafadine/).first().waitFor({ state: 'visible' });
      assert.doesNotMatch(await page.locator('body').innerText(), /DEA scheduling pending|pending DEA scheduling/i);
    };
    const hasSource = async (url) => assert.ok(await page.locator('a').evaluateAll((links, href) => links.some((a) => a.href === href), url), url);

    await load('/');
    await visible(page.locator('li, p, span'), 'Centanafadine (Simtriyo): ADHD in adults and pediatric patients ' + scope + '. ' + effective);
    await load('/references');
    await visible(page.locator('li'), 'FDA-approved for ADHD in adults and pediatric patients ' + scope + '. ' + effective);
    for (const url of sources) await hasSource(url);

    await load('/learn/adhd');
    const row = page.getByRole('row', { name: /Centanafadine/ });
    await visible(row.getByRole('cell'), scope);
    await row.getByRole('cell', { name: 'Schedule III', exact: true }).waitFor({ state: 'visible' });
    for (const url of sources) await hasSource(url);

    await load('/drug/centanafadine');
    await page.getByRole('heading', { name: 'Centanafadine', exact: true }).waitFor({ state: 'visible' });
    await page.getByText(effective, { exact: true }).waitFor({ state: 'visible' });
    await page.getByText('ADHD in adults and pediatric patients ' + scope, { exact: true }).waitFor({ state: 'visible' });
    await page.getByText('Current MAOI use or fewer than 14 days since stopping an MAOI', { exact: true }).waitFor({ state: 'visible' });
    for (const url of sources) await hasSource(url);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(new URL('/tools/switching', base).href);
    await page.getByRole('button', { name: /Methylphenidate.*Centanafadine/i }).click();
    await page.getByRole('heading', { name: /No routine stimulant overlap/ }).waitFor({ state: 'visible' });
    assert.equal(await page.getByText('Timeline', { exact: true }).count(), 0);
    await hasSource(sources[0]);

    await load('/tools/switching?from=centanafadine&to=amphetamine');
    await page.getByRole('heading', { name: /No routine stimulant overlap/ }).waitFor({ state: 'visible' });
    assert.equal(await page.getByText('Timeline', { exact: true }).count(), 0);

    await load('/tools/switching?from=phenelzine&to=centanafadine');
    await page.getByRole('heading', { name: /Wait at least 14 days after the last MAOI dose/ }).waitFor({ state: 'visible' });
    await load('/tools/switching?from=centanafadine&to=phenelzine');
    await page.getByRole('heading', { name: /Do not overlap Simtriyo and an MAOI/ }).waitFor({ state: 'visible' });
    assert.equal(await page.getByText(/days drug-free/i).count(), 0);

    await page.goto(new URL('/tools/interactions', base).href);
    await page.getByRole('button', { name: 'Simtriyo + linezolid' }).click();
    const assertContra = async () => {
      const card = page.locator('article').filter({ hasText: 'Simtriyo + MAOI: labeled contraindication' });
      await card.getByText('Contraindicated', { exact: true }).waitFor({ state: 'visible' });
      await card.getByText(/Wait at least 14 days after stopping the MAOI/).waitFor({ state: 'visible' });
      await hasSource(sources[0]);
    };
    await assertContra();
    for (const other of ['phenelzine', 'methylene-blue']) {
      await load('/tools/interactions?ids=' + other + ',centanafadine');
      await assertContra();
    }
    await load('/tools/interactions?ids=centanafadine,methylphenidate');
    await page.locator('article').filter({ hasText: 'Simtriyo + CNS stimulant: cardiovascular risk' }).getByText('Major', { exact: true }).waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    console.log('Simtriyo switching and interaction scenarios passed at ' + width + ' px.');
    await context.close();
    console.log('Home, References, ADHD lesson and Simtriyo card passed at ' + width + ' px.');
  }
} finally {
  await browser.close();
}
