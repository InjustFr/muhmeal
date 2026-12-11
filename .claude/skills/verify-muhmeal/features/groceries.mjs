export default async ({ page, expect, shot, sql }) => {
    const stock = (name) => Number(sql(`select stock_twelfths from item where name = '${name}'`));
    const row = (name) => page.getByTestId('tick-row').filter({ hasText: name });
    const line = (name) => page.getByTestId('bought-line').filter({ hasText: name });
    const before = { yoghurt: stock('Yoghurt'), cheddar: stock('Cheddar'), leeks: stock('Leeks') };

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pantry' }).click();
    await page.getByTestId('go-shopping').click();
    await expect(page.getByTestId('start-shopping')).toBeVisible();
    await expect(row('Yoghurt')).toHaveAttribute('aria-checked', 'true');
    await row('Leeks').click();
    await expect(row('Leeks')).toHaveAttribute('aria-checked', 'false');
    await shot('groceries-1-prepare');

    await page.getByTestId('start-shopping').click();
    await expect(page.getByTestId('progress')).toBeVisible();
    await expect(row('Leeks')).toHaveCount(0);
    await row('Yoghurt').click();
    await row('Cheddar').click();
    await expect(page.getByTestId('progress')).toContainText('2 of');
    await shot('groceries-2-shopping');
    console.log(`open list items (ticked|total): ${sql(`select count(*) filter (where ticked), count(*) from grocery_item`)}`);

    await page.getByTestId('back-home').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Put away' })).toBeVisible();
    await expect(line('Yoghurt').getByTestId('bought-preview')).toHaveText('0 → 1 tub');
    await shot('groceries-3-put-away');
    await page.getByTestId('put-away-done').click();
    await expect(page.getByTestId('toast').filter({ hasText: 'Groceries put away' })).toBeVisible();
    await expect(page.getByTestId('start-shopping')).toBeVisible();
    await shot('groceries-4-done');

    const after = { yoghurt: stock('Yoghurt'), cheddar: stock('Cheddar'), leeks: stock('Leeks') };
    console.log(`stock twelfths before ${JSON.stringify(before)} after ${JSON.stringify(after)}; open lists: ${sql('select count(*) from grocery_list')}`);
    expect(after.yoghurt).toBeGreaterThan(before.yoghurt);
    expect(after.cheddar).toBeGreaterThan(before.cheddar);
    expect(after.leeks).toBe(before.leeks);
    expect(sql('select count(*) from grocery_list')).toBe('0');
};
