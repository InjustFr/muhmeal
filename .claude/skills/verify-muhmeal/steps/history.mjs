export default async ({ page, expect, shot, sql }) => {
    const title = `History brunch ${Date.now().toString(36)}`;
    const eggs = () => Number(sql(`select stock_twelfths from item where name = 'Eggs'`));
    const stored = () => sql(`select count(*) from meal where title = '${title}'`);
    const eggsBefore = eggs();

    await page.getByTestId('log-meal').click();
    const sheet = page.getByRole('dialog', { name: 'Log a meal' });
    await sheet.getByLabel('Title').fill(title);
    await sheet.getByTestId('picker-open').click();
    await sheet.getByRole('searchbox', { name: 'Search ingredients' }).fill('Eggs');
    await sheet.getByTestId('picker-option').filter({ hasText: 'Eggs' }).first().click();
    await sheet.getByTestId('submit-meal').click();
    await expect(sheet.getByTestId('cook-success')).toBeVisible();
    await sheet.getByRole('button', { name: 'Done' }).click();
    const eggsAfterMeal = eggs();
    expect(eggsAfterMeal).toBeLessThan(eggsBefore);

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'History' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
    const meal = page.getByTestId('meal').filter({ hasText: title });
    await expect(meal).toHaveCount(1);
    await expect(meal.getByTestId('eater').first()).toBeVisible();
    await meal.getByTestId('toggle-lines').click();
    await expect(meal.getByTestId('meal-line')).toContainText('Eggs');
    await shot('history-1-meal-and-lines');
    console.log(`stored meals titled ${title}: ${stored()}; eggs twelfths ${eggsBefore} -> ${eggsAfterMeal}`);

    await meal.getByRole('button', { name: `Delete ${title}` }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Delete this meal?' });
    await expect(dialog).toContainText('Adds what the meal used to the stock again.');
    await shot('history-2-delete-dialog');
    await dialog.getByTestId('confirm-delete-meal').click();
    await expect(page.getByTestId('toast').filter({ hasText: 'Meal deleted' })).toBeVisible();
    await expect(meal).toHaveCount(0);
    await shot('history-3-deleted');

    console.log(`after delete: meals ${stored()}; eggs twelfths ${eggs()}`);
    expect(stored()).toBe('0');
    expect(eggs()).toBe(eggsBefore);
};
