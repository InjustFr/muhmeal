export default async ({ page, expect, shot, sql }) => {
    const title = `Late brunch ${Date.now().toString(36)}`;
    const stock = () => Number(sql(`select stock_twelfths from item where name = 'Eggs'`));
    const before = stock();

    await page.getByTestId('log-meal').click();
    const sheet = page.getByRole('dialog', { name: 'Log a meal' });
    await expect(sheet.getByTestId('submit-meal')).toBeDisabled();
    await sheet.getByRole('button', { name: 'Breakfast' }).click();
    await sheet.getByRole('button', { name: 'Yesterday' }).click();
    await sheet.getByLabel('Title').fill(title);
    await sheet.getByTestId('picker-open').click();
    await sheet.getByRole('searchbox', { name: 'Search ingredients' }).fill('Eggs');
    await sheet.getByTestId('picker-option').filter({ hasText: 'Eggs' }).first().click();
    await sheet.getByRole('button', { name: 'Sam' }).click();
    await expect(sheet.getByRole('button', { name: 'Sam' })).toHaveAttribute('data-state', 'off');
    await expect(sheet.getByTestId('submit-meal')).toBeEnabled();
    await shot('log-meal-1-sheet');

    await sheet.getByTestId('submit-meal').click();
    await expect(sheet.getByTestId('cook-success')).toBeVisible();
    await sheet.getByRole('button', { name: 'Done' }).click();
    await expect(sheet).toBeHidden();

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'History' }).click();
    const meal = page.getByTestId('meal').filter({ hasText: title });
    await expect(meal).toHaveCount(1);
    await expect(meal.getByTestId('eater')).toHaveText(['Demo']);
    await shot('log-meal-2-history');

    const stored = sql(`select type, eaten_on = current_date - 1, (select count(*) from meal_line where meal_id = meal.id) from meal where title = '${title}'`);
    console.log(`stored meal (type|yesterday|lines): ${stored}; eggs twelfths ${before} -> ${stock()}`);
    expect(stored).toBe('breakfast|t|1');
    expect(stock()).toBeLessThan(before);

    const seitan = () => Number(sql(`select stock_twelfths from item where name = 'Seitan'`));
    const seitanBefore = seitan();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Cook' }).click();
    await page.getByRole('button', { name: /^Make it: Seitan$/ }).click();
    const prep = page.getByRole('dialog', { name: 'Make Seitan' });
    await expect(prep.getByTestId('prep-preview')).toBeVisible();
    await shot('prep-1-sheet');
    await prep.getByTestId('submit-prep').click();
    await expect(prep.getByText('All done!')).toBeVisible();
    await shot('prep-2-all-done');
    await prep.getByRole('button', { name: 'Done' }).click();
    console.log(`seitan twelfths ${seitanBefore} -> ${seitan()}`);
    expect(seitan()).toBeGreaterThan(seitanBefore);
};
