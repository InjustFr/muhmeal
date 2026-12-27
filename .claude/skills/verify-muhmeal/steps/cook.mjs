export default async ({ page, expect, shot, sql }) => {
    const stock = (name) => Number(sql(`select stock_twelfths from item where name = '${name}'`));
    const before = { pasta: stock('Pasta'), tomatoes: stock('Canned tomatoes'), oil: stock('Olive oil') };
    const meals = () => Number(sql(`select count(*) from meal where title = 'Pasta al pomodoro'`));
    const mealsBefore = meals();
    const card = page.getByTestId('recipe-card').filter({ has: page.getByRole('link', { name: 'Pasta al pomodoro', exact: true }) });

    await expect(page.getByRole('heading', { level: 1, name: 'Cook' })).toBeVisible();
    await expect(card).toContainText('Can cook');
    await shot('cook-1-cook-page');

    await page.getByRole('button', { name: 'Cook it: Pasta al pomodoro' }).click();
    const sheet = page.getByRole('dialog', { name: 'Cook Pasta al pomodoro' });
    await expect(sheet.getByLabel('Title')).toHaveValue('Pasta al pomodoro');
    await expect(sheet.getByRole('button', { name: 'Demo' })).toHaveAttribute('data-state', 'on');
    const pasta = sheet.getByTestId('used-line').filter({ hasText: 'Pasta' }).first();
    console.log(`preview: ${await pasta.getByTestId('used-preview').innerText()}`);
    await shot('cook-2-sheet');

    await sheet.getByTestId('submit-meal').click();
    await expect(sheet.getByTestId('cook-success')).toBeVisible();
    await expect(page.getByTestId('toast').filter({ hasText: 'Meal logged' })).toBeVisible();
    await shot('cook-3-success');
    await sheet.getByRole('button', { name: 'Done' }).click();
    await expect(sheet).toBeHidden();

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'History' }).click();
    await expect(page.getByTestId('meal').filter({ hasText: 'Pasta al pomodoro' }).first()).toBeVisible();
    await shot('cook-4-history');

    const after = { pasta: stock('Pasta'), tomatoes: stock('Canned tomatoes'), oil: stock('Olive oil') };
    console.log(`stock twelfths before ${JSON.stringify(before)} after ${JSON.stringify(after)}; meals ${mealsBefore} -> ${meals()}`);
    expect(after.pasta).toBeLessThan(before.pasta);
    expect(after.tomatoes).toBeLessThan(before.tomatoes);
    expect(after.oil).toBe(before.oil);
    expect(meals()).toBe(mealsBefore + 1);
};
