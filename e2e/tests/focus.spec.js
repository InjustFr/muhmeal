import { expect, test } from './support/test.js';
import { api, discardOpenList } from './support/api.js';
import { signIn, unique } from './support/session.js';

const ingredient = (page, name, stock = 24) => api(page, 'POST', '/api/items', { name, location: 'pantry', unit: 'piece', stock });

test.beforeEach(async ({ page }) => {
    await signIn(page);
});

test('removing a line gives the keyboard focus to the same button of the next line, then to the picker', async ({ page }) => {
    const items = [await ingredient(page, unique('Kale')), await ingredient(page, unique('Beet')), await ingredient(page, unique('Fennel'))];
    const recipe = await api(page, 'POST', '/api/recipes', { name: unique('Tray bake'), lines: items.map(({ id }) => ({ ingredientId: id, amount: 12 })), output: null });
    await page.goto(`/recipes/${recipe.id}/edit`);
    const remove = (item) => page.getByRole('button', { name: `Remove ${item.name}` });

    await remove(items[1]).press('Enter');
    await expect(remove(items[2])).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(remove(items[0])).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('picker-open')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.getByRole('searchbox', { name: 'Search ingredients' })).toBeFocused();
    await page.getByRole('button', { name: 'Close the search' }).press('Enter');
    await expect(page.getByTestId('picker-open')).toBeFocused();
});

test('a row that moves keeps the keyboard focus, and its stopped button ignores Enter', async ({ page }) => {
    const names = [unique('Aubergine'), unique('Aubergine')];
    for (const name of names) await ingredient(page, name, 12);
    await page.goto('/pantry');
    await page.getByRole('searchbox').fill('Aubergine');
    const less = page.getByRole('button', { name: `One less ${names[0]}` });

    await less.press('Enter');
    await expect(page.getByTestId('item-row').last()).toContainText(names[0]);
    await expect(less).toBeFocused();
    await expect(less).toBeDisabled();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('item-row').last()).toContainText('Out');
    await expect.poll(async () => (await api(page, 'GET', '/api/items')).find((item) => item.name === names[0]).stock).toBe(0);
});

test('a ticked grocery keeps the keyboard focus while it sinks', async ({ page }) => {
    await discardOpenList(page);
    const items = [await ingredient(page, unique('Chard'), 0), await ingredient(page, unique('Chard'), 0), await ingredient(page, unique('Chard'), 0)];
    await api(page, 'POST', '/api/grocery-list', { itemIds: items.map(({ id }) => id) });
    await page.goto('/groceries');

    for (const { name } of [items[0], items[1]]) {
        const row = page.getByTestId('tick-row').filter({ hasText: name });
        await row.press('Space');
        await expect(row).toBeChecked();
        await expect(row).toBeFocused();
    }
    await discardOpenList(page);
});

test('a sheet gives the focus back to its opener, or to its neighbour when the opener is gone', async ({ page }) => {
    const names = [unique('Celery'), unique('Celery')].sort();
    for (const name of names) await ingredient(page, name);
    await page.goto('/pantry');
    await page.getByRole('searchbox').fill('Celery');
    const edit = (name) => page.getByRole('button', { name: `${name} (edit)` });

    await edit(names[0]).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit item' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(edit(names[0])).toBeFocused();

    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Edit item' }).getByRole('button', { name: 'Delete' }).press('Enter');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).press('Enter');
    await expect(edit(names[0])).toHaveCount(0);
    await expect(edit(names[1])).toBeFocused();
});

test('a link to another page gives the focus to that page', async ({ page }) => {
    await page.goto('/recipes');
    await page.getByRole('link', { name: 'Pasta al pomodoro', exact: true }).press('Enter');

    await expect(page.getByRole('heading', { level: 1, name: 'Pasta al pomodoro' })).toBeVisible();
    await expect(page.getByRole('main')).toBeFocused();
});

test('a click on nothing lets the focus go for good', async ({ page }) => {
    const name = unique('Parsnip');
    const created = await ingredient(page, name);
    await page.goto('/pantry');
    await page.getByRole('searchbox').fill('Parsnip');
    const edit = page.getByRole('button', { name: `${name} (edit)` });
    await edit.focus();
    await page.getByRole('heading', { level: 1 }).click();

    await api(page, 'DELETE', `/api/items/${created.id}`);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(edit).toHaveCount(0);
    await expect(page.getByRole('searchbox')).not.toBeFocused();
});
