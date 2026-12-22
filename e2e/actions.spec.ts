import { expect, test } from '@playwright/test';

test('an action is found among dozens on a narrow screen [spec: actions/found-among-many]', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/s/github/r/repos/octocat/Hello-World');
  await page.getByRole('button', { name: /^All \d+ actions$/ }).click();
  const list = page.getByRole('dialog');
  await expect(list.getByRole('status')).toHaveText(/^\d{2} actions$/);

  await list.getByRole('searchbox', { name: 'Search actions' }).fill('fork');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await list.getByRole('button', { name: /fork/i }).click();
  await expect(page.getByRole('dialog').getByRole('textbox', { name: 'branch' })).toBeVisible();
});

test('a whole list is emptied only by its name [spec: actions/whole-list-asks-for-its-name]', async ({ page }) => {
  await page.goto('/s/kubernetes/r/api/v1/namespaces/default/pods');
  const rows = page.getByRole('main').getByRole('row');
  await expect(rows.nth(1)).toBeVisible();

  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete collection of Pod' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('whole list');
  await expect(question.getByRole('status')).toHaveText(/\d+ records/);
  const run = question.getByRole('button', { name: 'Run' });
  await question.getByRole('textbox').fill('pods');
  await expect(run).toBeDisabled();
  await question.getByRole('textbox').fill('default/pods');
  await run.click();
  await expect(rows.nth(1)).toHaveCount(0);
});

test('a link to an action asks in a question that holds all it says [spec: actions/link-runs-nothing]', async ({ page }) => {
  await page.goto('/s/github/r/orgs/octo/actions/runners?panel=action%3Aregistration-token');
  const question = page.getByRole('alertdialog');
  const run = question.getByRole('button', { name: 'Run' });
  await expect(run).toBeVisible();
  const [box, button] = [(await question.boundingBox())!, (await run.boundingBox())!];
  expect(button.x + button.width).toBeLessThanOrEqual(box.x + box.width);

  await run.click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Done' })).toBeVisible();
});
