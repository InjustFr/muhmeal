export default async ({ page, expect, shot, sql }) => {
    const name = `Oat drink ${Date.now().toString(36)}`;
    const row = page.getByTestId('item-row').filter({ has: page.getByRole('button', { name: `${name} (edit)` }) });
    const stored = () => sql(`select location, unit, stock_twelfths from item where name = '${name}'`);

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pantry' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pantry' })).toBeVisible();
    await expect(page.getByTestId('running-low')).toContainText('running low');
    await shot('pantry-1-list');

    await page.getByRole('searchbox', { name: 'Search or add an item' }).fill(name);
    await page.getByRole('button', { name: `Add “${name}”` }).click();
    const sheet = page.getByRole('dialog', { name: 'New item' });
    await expect(sheet.getByLabel('Name')).toHaveValue(name);
    await sheet.getByRole('button', { name: 'Fridge' }).click();
    await sheet.getByRole('combobox', { name: 'Counted in' }).click();
    await page.getByRole('option', { name: 'carton' }).click();
    await sheet.getByRole('button', { name: 'Less in stock' }).click();
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();
    await page.getByRole('searchbox', { name: 'Search or add an item' }).fill('');
    await expect(row).toBeVisible();
    console.log(`stored after save (location|unit|twelfths): ${stored()}`);

    await row.getByRole('button', { name: `One more ${name}` }).click();
    await row.getByRole('button', { name: `One more ${name}` }).click();
    await expect(row.getByRole('button', { name: /^Set the stock of/ })).toContainText('2 cartons');
    await shot('pantry-2-added-and-stepped');
    await expect.poll(stored).toBe('fridge|carton|24');
    const after = stored();
    console.log(`stored after two steps up: ${after}`);
    expect(after).toBe('fridge|carton|24');
};
