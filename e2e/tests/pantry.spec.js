import { expect, test } from './support/test.js';
import { signIn, unique } from './support/session.js';

const row = (page, name) => page.getByTestId('item-row').filter({ has: page.getByRole('button', { name: `${name} (edit)` }) });
const quantity = (page, name) => row(page, name).getByRole('button', { name: /^Set the stock of/ });
const search = (page) => page.getByRole('searchbox', { name: 'Search or add an item' });
const place = (page, name) => page.getByRole('group', { name: 'Place' }).getByRole('button', { name });
const kindTab = (page, name) => page.getByRole('group', { name: 'Show' }).getByRole('button', { name });

async function addItem(page, name, { location = 'Fridge', unit = null, empty = false } = {}) {
    await search(page).fill(name);
    await page.getByRole('button', { name: `Add “${name}”` }).click();
    const sheet = page.getByRole('dialog', { name: 'New item' });
    await expect(sheet.getByLabel('Name')).toHaveValue(name);
    await sheet.getByRole('button', { name: location }).click();
    if (unit) {
        await sheet.getByRole('combobox', { name: 'Counted in' }).click();
        await page.getByRole('option', { name: unit }).click();
    }
    if (empty) await sheet.getByRole('button', { name: 'Less in stock' }).click();
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();
    await expect(row(page, name)).toBeVisible();
    await search(page).fill('');
    await expect(row(page, name)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
    await signIn(page);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pantry' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pantry' })).toBeVisible();
});

test('the demo kitchen is listed by place with the empty and low ones flagged', async ({ page }) => {
    await expect(row(page, 'Olive oil')).toBeVisible();
    await expect(row(page, 'Yoghurt')).toContainText('Out');
    await expect(row(page, 'Cheddar')).toContainText('Low');
    await expect(row(page, 'Milk')).not.toContainText('Low');
    await expect(quantity(page, 'Milk')).toContainText('1¾ cartons');
    await expect(quantity(page, 'Eggs')).toHaveText(/8$/);

    await place(page, 'Freezer').click();
    await expect(row(page, 'Peas')).toBeVisible();
    await expect(row(page, 'Milk')).toHaveCount(0);
});

test('the running-low chip leads to the groceries', async ({ page }) => {
    await expect(page.getByTestId('running-low')).toContainText('running low');
    await page.getByTestId('running-low').click();

    await expect(page).toHaveURL(/\/groceries$/);
});

test('household items are a kind of their own and hide what only ingredients have', async ({ page }) => {
    const ingredientOnly = ['Track by hand', 'Buy in', 'Variant of'];
    await expect(row(page, 'Toilet paper')).toHaveCount(0);
    await kindTab(page, 'Household').click();
    await expect(page.getByRole('group', { name: 'Place' })).toHaveCount(0);
    await expect(row(page, 'Toilet paper')).toContainText('Low');
    await expect(row(page, 'Milk')).toHaveCount(0);

    await row(page, 'Toilet paper').getByRole('button', { name: 'Toilet paper (edit)' }).click();
    let sheet = page.getByRole('dialog', { name: 'Edit item' });
    const kind = sheet.getByRole('group', { name: 'What it is' });
    await expect(kind.getByRole('button', { name: 'Household item' })).toHaveAttribute('data-state', 'on');
    await expect(sheet.getByRole('switch', { name: 'Stock alert' })).toBeVisible();
    for (const field of ingredientOnly) await expect(sheet.getByText(field, { exact: true })).toHaveCount(0);
    await expect(sheet.getByRole('group', { name: 'Where it lives' })).toHaveCount(0);
    await kind.getByRole('button', { name: 'Ingredient' }).click();
    await expect(sheet.getByRole('group', { name: 'Where it lives' }).getByRole('button', { name: 'Pantry' })).toHaveAttribute('data-state', 'on');
    await expect(sheet.getByRole('group', { name: 'Where it lives' }).getByRole('button', { name: 'Home' })).toHaveCount(0);
    for (const field of ['Track by hand', 'Buy in']) await expect(sheet.getByText(field, { exact: true }).first()).toBeVisible();
    await page.keyboard.press('Escape');

    const name = unique('Sponges');
    await search(page).fill(name);
    await page.getByRole('button', { name: `Add “${name}”` }).click();
    sheet = page.getByRole('dialog', { name: 'New item' });
    await expect(sheet.getByRole('group', { name: 'What it is' }).getByRole('button', { name: 'Household item' })).toHaveAttribute('data-state', 'on');
    await expect(sheet.getByRole('group', { name: 'Where it lives' })).toHaveCount(0);
    for (const field of ingredientOnly) await expect(sheet.getByText(field, { exact: true })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();

    await search(page).fill('');
    await expect(row(page, name)).toBeVisible();
    await kindTab(page, 'Ingredients').click();
    await place(page, 'Pantry').click();
    await expect(place(page, 'Home')).toHaveCount(0);
    await expect(row(page, name)).toHaveCount(0);
    await expect(row(page, 'Rice')).toBeVisible();
    const saved = await page.evaluate(async (wanted) => (await (await fetch('/api/items')).json()).find((item) => item.name === wanted), name);
    expect([saved.kind, saved.location, saved.manual, saved.variantOf]).toEqual(['household', 'home', true, null]);
});

test('an ingredient without a stock alert is never running low', async ({ page }) => {
    const name = unique('Pesto');
    await search(page).fill(name);
    await page.getByRole('button', { name: `Add “${name}”` }).click();
    const sheet = page.getByRole('dialog', { name: 'New item' });
    await sheet.getByRole('button', { name: 'Less in stock' }).click();
    await sheet.getByRole('switch', { name: 'Stock alert' }).click();
    await expect(sheet.getByRole('group', { name: 'Running low at' })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();
    await search(page).fill(name);

    await expect(row(page, name)).toContainText('Out');
    await expect(row(page, name)).not.toContainText('Low');
});

test('rows that are out sit dimmed at the bottom of their place', async ({ page }) => {
    await place(page, 'Fridge').click();
    await expect(row(page, 'Yoghurt')).toBeVisible();
    const outs = await page.getByTestId('item-row').evaluateAll((rows) => rows.map((element) => element.classList.contains('row--out')));
    expect(outs).toContain(true);
    expect(outs).toEqual([...outs].sort((a, b) => Number(a) - Number(b)));
});

test('searching offers to add a new name, and the ingredient is created with the stock set in the sheet', async ({ page }) => {
    const name = unique('Leeks');
    await search(page).fill(name);
    await expect(page.getByTestId('item-row')).toHaveCount(0);
    await page.getByRole('button', { name: `Add “${name}”` }).click();
    const sheet = page.getByRole('dialog', { name: 'New item' });
    await expect(sheet.getByLabel('Name')).toHaveValue(name);
    await sheet.getByRole('button', { name: 'Fridge' }).click();
    await expect(sheet.getByRole('group', { name: 'Units in stock' })).toContainText('1');
    await sheet.getByRole('button', { name: 'More in stock' }).click();
    await sheet.getByRole('button', { name: '¾' }).click();
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(row(page, name)).toBeVisible();
    await expect(page.getByRole('button', { name: `Add “${name}”` })).toHaveCount(0);
    await expect(quantity(page, name)).toHaveText(/2¾$/);
    await expect(row(page, name)).not.toContainText('Out');

    await page.reload();
    await search(page).fill(name);
    await expect(quantity(page, name)).toHaveText(/2¾$/);
});

test('an ingredient added with no stock is out', async ({ page }) => {
    const name = unique('Chives');
    await addItem(page, name, { empty: true });

    await expect(row(page, name)).toContainText('Out');
    await expect(quantity(page, name)).toHaveText(/0$/);
});

test('editing an ingredient offers no stock to set', async ({ page }) => {
    await row(page, 'Milk').getByRole('button', { name: 'Milk (edit)' }).click();
    const sheet = page.getByRole('dialog', { name: 'Edit item' });

    await expect(sheet.getByLabel('Name')).toHaveValue('Milk');
    await expect(sheet.getByRole('group', { name: 'Units in stock' })).toHaveCount(0);
});

test('two taps on plus are sent as one change and survive a reload', async ({ page }) => {
    const name = unique('Carrots');
    await addItem(page, name, { empty: true });
    const adjustments = [];
    page.on('request', (request) => request.url().endsWith('/adjust') && adjustments.push(request.postDataJSON()));

    const plus = row(page, name).getByRole('button', { name: `One more ${name}` });
    await plus.click();
    await plus.click();
    await expect(quantity(page, name)).toHaveText(/2$/);
    await expect(row(page, name)).not.toContainText('Out');
    await expect.poll(() => adjustments.length).toBe(1);
    expect(adjustments).toEqual([{ by: 24 }]);

    await row(page, name).getByRole('button', { name: `One less ${name}` }).click();
    await expect.poll(() => adjustments.length).toBe(2);
    expect(adjustments[1]).toEqual({ by: -12 });

    await page.reload();
    await search(page).fill(name);
    await expect(quantity(page, name)).toHaveText(/1$/);
});

test('the minus never goes below zero', async ({ page }) => {
    const name = unique('Lemons');
    await addItem(page, name, { empty: true });

    await expect(row(page, name).getByRole('button', { name: `One less ${name}` })).toBeDisabled();
    await row(page, name).getByRole('button', { name: `One more ${name}` }).click();
    await row(page, name).getByRole('button', { name: `One less ${name}` }).click();

    await expect(quantity(page, name)).toHaveText(/0$/);
    await expect(row(page, name)).toContainText('Out');
});

test('a fraction chip sets the stock to three quarters of a container', async ({ page }) => {
    const name = unique('Cream');
    await addItem(page, name, { unit: 'Carton', empty: true });

    await quantity(page, name).click();
    const sheet = page.getByRole('dialog', { name: `How much ${name}?` });
    await sheet.getByRole('button', { name: '¾' }).click();
    await expect(sheet.getByTestId('stock-summary')).toHaveText('¾ carton');
    await sheet.getByRole('button', { name: 'Set stock' }).click();
    await expect(sheet).toBeHidden();

    await expect(quantity(page, name)).toContainText('¾ carton');

    await quantity(page, name).click();
    await sheet.getByRole('button', { name: 'More' }).click();
    await expect(sheet.getByTestId('stock-summary')).toHaveText('1¾ cartons');
    await sheet.getByRole('button', { name: 'Set stock' }).click();
    await expect(sheet).toBeHidden();
    await page.reload();
    await search(page).fill(name);
    await expect(quantity(page, name)).toContainText('1¾ cartons');
});

test('an ingredient is renamed and moved to the freezer', async ({ page }) => {
    const name = unique('Berries');
    const renamed = unique('Frozen berries');
    await addItem(page, name);

    await row(page, name).getByRole('button', { name: `${name} (edit)` }).click();
    const sheet = page.getByRole('dialog', { name: 'Edit item' });
    await expect(sheet.getByLabel('Name')).toHaveValue(name);
    await sheet.getByLabel('Name').fill(renamed);
    await sheet.getByRole('button', { name: 'Freezer' }).click();
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();

    await place(page, 'Fridge').click();
    await expect(row(page, renamed)).toHaveCount(0);
    await place(page, 'Freezer').click();
    await expect(row(page, renamed)).toBeVisible();
    await expect(row(page, name)).toHaveCount(0);
});

test('an ingredient is made a variant of another and bought only in some months', async ({ page }) => {
    const main = unique('Zucchini');
    const variant = unique('Frozen zucchini');
    await addItem(page, main);
    await addItem(page, variant, { location: 'Freezer' });

    await row(page, variant).getByRole('button', { name: `${variant} (edit)` }).click();
    const sheet = page.getByRole('dialog', { name: 'Edit item' });
    await sheet.getByRole('combobox', { name: 'Variant of' }).click();
    await page.getByRole('option', { name: main }).click();
    await sheet.getByTestId('never').click();
    await sheet.getByRole('button', { name: 'Jan' }).click();
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();

    const saved = await page.evaluate(async (name) => (await (await fetch('/api/items')).json()).find((item) => item.name === name), variant);
    const mainId = await page.evaluate(async (name) => (await (await fetch('/api/items')).json()).find((item) => item.name === name).id, main);
    expect([saved.variantOf, saved.months]).toEqual([mainId, [1]]);
});

test('a name already taken is refused, ignoring case', async ({ page }) => {
    const name = unique('Basil');
    await addItem(page, name);

    await search(page).fill(name.toUpperCase());
    await expect(row(page, name)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Add “/ })).toHaveCount(0);

    await row(page, name).getByRole('button', { name: `${name} (edit)` }).click();
    const sheet = page.getByRole('dialog', { name: 'Edit item' });
    await sheet.getByLabel('Name').fill('MILK');
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet.getByRole('alert')).toHaveText('There is already an item called “MILK”.');
    await expect(sheet).toBeVisible();
});

test('save and add another keeps the sheet open for the next ingredient', async ({ page }) => {
    const first = unique('Thyme');
    const second = unique('Sage');
    await search(page).fill(first);
    await page.getByRole('button', { name: `Add “${first}”` }).click();
    const sheet = page.getByRole('dialog', { name: 'New item' });
    await sheet.getByRole('button', { name: 'Save & add another' }).click();
    await expect(sheet.getByLabel('Name')).toHaveValue('');
    await expect(sheet.getByLabel('Name')).toBeFocused();
    await sheet.getByLabel('Name').fill(second);
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();

    await search(page).fill('');
    await expect(row(page, first)).toBeVisible();
    await expect(row(page, second)).toBeVisible();
});

test('an ingredient is deleted after a confirmation', async ({ page }) => {
    const name = unique('Parsley');
    await addItem(page, name);

    await row(page, name).getByRole('button', { name: `${name} (edit)` }).click();
    await page.getByRole('dialog', { name: 'Edit item' }).getByRole('button', { name: 'Delete' }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toContainText(`Delete ${name}?`);
    const layer = (dialog) => dialog.evaluate((element) => Number(getComputedStyle(element.closest('.modal') ?? element).zIndex));
    expect(await layer(confirmation)).toBeGreaterThan(await layer(page.getByRole('dialog', { name: 'Edit item', includeHidden: true })));
    await confirmation.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('dialog', { name: 'Edit item', includeHidden: true })).toHaveCount(0);
    await expect(row(page, name)).toHaveCount(0);
    await page.reload();
    await search(page).fill(name);
    await expect(row(page, name)).toHaveCount(0);
});
