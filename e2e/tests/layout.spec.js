import { expect, test } from './support/test.js';
import { api, discardOpenList } from './support/api.js';
import { signIn } from './support/session.js';
import { expectCleanLayout, expectCleanWidths } from './support/layout.js';

const PAGES = ['/', '/pantry', '/recipes', '/recipes/new', '/groceries', '/history', '/settings', '/credits'];
const longName = (label, length) => `${label}${Date.now().toString(36)}`.padEnd(length, '_courgettes_farcies');

async function longKitchen(page) {
    const item = await api(page, 'POST', '/api/items', { name: longName('Item', 60), location: 'fridge', unit: 'carton', stock: 11987 });
    const variant = await api(page, 'POST', '/api/items', { name: longName('Variant', 60), location: 'freezer', unit: 'carton', stock: 11987, variantOf: item.id });
    const output = await api(page, 'POST', '/api/items', { name: longName('Output', 60), location: 'pantry', unit: 'carton', stock: 0 });
    const lines = [{ ingredientId: item.id, amount: 3 }];
    const prep = await api(page, 'POST', '/api/recipes', { name: longName('Prep', 80), lines, output: { ingredientId: output.id, yield: 33 } });
    const dish = await api(page, 'POST', '/api/recipes', { name: longName('Dish', 80), lines: [...lines, { ingredientId: variant.id, amount: null, optional: true }, { ingredientId: output.id, amount: 12 }], output: null });
    const cooked = await api(page, 'POST', '/api/recipes', { name: longName('Cooked', 80), lines, output: null });
    const { members } = await page.evaluate(() => JSON.parse(document.getElementById('app-session').textContent));
    const title = longName('Meal', 80);
    await api(page, 'POST', '/api/meals', { title, type: 'breakfast', eatenOn: '2026-10-05', eaterIds: members.map((member) => member.id), used: [{ ingredientId: item.id, amount: 5 }] });
    return { item, variant, output, prep, dish, cooked, title };
}

let kitchen;

test.beforeEach(async ({ page }) => {
    await signIn(page);
    kitchen ??= await longKitchen(page);
});

for (const path of PAGES) {
    test(`nothing is cut off on ${path}`, async ({ page }) => {
        await discardOpenList(page);
        await expectCleanLayout(page, path);
    });
}

test('nothing is cut off on the pages of long recipes', async ({ page }) => {
    test.slow();
    for (const { id } of [kitchen.dish, kitchen.prep]) {
        await expectCleanLayout(page, `/recipes/${id}`);
        await expectCleanLayout(page, `/recipes/${id}/edit`);
    }
});

test('nothing is cut off while shopping and putting long items away', async ({ page }) => {
    await discardOpenList(page);
    const { items } = await api(page, 'POST', '/api/grocery-list', { itemIds: [kitchen.item.id, kitchen.variant.id, kitchen.output.id] });
    const ticked = items.find((entry) => entry.itemId === kitchen.item.id);
    await api(page, 'PUT', `/api/grocery-list/items/${ticked.id}/ticked`, { ticked: true });

    await expectCleanLayout(page, '/groceries');
    await page.goto('/groceries/put-away');
    await page.getByTestId('toggle-unbought').click();
    await expect(page.getByTestId('tick-row')).toHaveCount(2);
    await expectCleanWidths(page, '/groceries/put-away');
    await discardOpenList(page);
});

test('nothing is cut off in the pantry sheets of a long item', async ({ page }) => {
    test.slow();
    await page.goto('/pantry');
    await page.getByRole('button', { name: `${kitchen.variant.name} (edit)` }).click();
    await expect(page.getByRole('dialog', { name: 'Edit item' })).toBeVisible();
    await expectCleanWidths(page, 'the edit sheet');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectCleanWidths(page, 'the delete confirmation');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: `Set the stock of ${kitchen.item.name}` }).click();
    await expect(page.getByTestId('stock-summary')).toBeVisible();
    await expectCleanWidths(page, 'the stock sheet');
    await page.keyboard.press('Escape');

    await page.getByRole('searchbox').fill(longName('New', 60));
    await expectCleanWidths(page, 'the pantry search');
    await page.getByTestId('add-named').click();
    await expect(page.getByRole('dialog', { name: 'New item' })).toBeVisible();
    await expectCleanWidths(page, 'the new item sheet');
});

test('nothing is cut off in the sheets that cook a long recipe', async ({ page }) => {
    test.slow();
    await page.getByRole('button', { name: `Cook it: ${kitchen.cooked.name}` }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: 'Another day' }).click();
    await sheet.getByTestId('picker-open').click();
    await expect(sheet.getByTestId('picker-option').first()).toBeVisible();
    await expectCleanWidths(page, 'the meal sheet');
    await sheet.getByTestId('submit-meal').click();
    await expect(sheet.getByTestId('cook-success')).toBeVisible();
    await expectCleanWidths(page, 'the cooked meal');
    await page.keyboard.press('Escape');

    await page.goto(`/recipes/${kitchen.prep.id}`);
    await page.getByTestId('make-it').click();
    await expect(page.getByTestId('prep-preview')).toBeVisible();
    await expectCleanWidths(page, 'the prep sheet');
});

test('nothing is cut off in a long meal of the history', async ({ page }) => {
    await page.goto('/history');
    const meal = page.getByTestId('meal').filter({ hasText: kitchen.title });
    await meal.getByTestId('toggle-lines').click();
    await expect(meal.getByTestId('meal-line')).toBeVisible();
    await expectCleanWidths(page, '/history');
    await meal.getByRole('button', { name: `Delete ${kitchen.title}` }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectCleanWidths(page, 'the delete meal dialog');
});
