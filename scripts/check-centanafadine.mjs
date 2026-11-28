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
    await context.close();
    console.log('Home, References, ADHD lesson and Simtriyo card passed at ' + width + ' px.');
  }
} finally {
  await browser.close();
}
