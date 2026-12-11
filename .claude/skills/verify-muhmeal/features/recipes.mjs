export default async ({ page, expect, shot, sql }) => {
    const dish = `Leek omelette ${Date.now().toString(36)}`;
    const card = page.getByTestId('recipe-card').filter({ has: page.getByRole('link', { name: dish, exact: true }) });

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Recipes' }).click();
    await page.getByRole('link', { name: 'New recipe' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'New recipe' })).toBeVisible();
    await page.getByLabel('Name', { exact: true }).fill(dish);
    for (const name of ['Eggs', 'Leeks', 'Milk']) {
        await page.getByTestId('picker-open').click();
        await page.getByRole('searchbox', { name: 'Search ingredients' }).fill(name);
        await page.getByTestId('picker-option').filter({ hasText: name }).first().click();
    }
    await expect(page.getByTestId('recipe-line')).toHaveCount(3);
    await shot('recipes-1-editor');
    await page.getByTestId('save-recipe').click();

    await expect(page.getByRole('heading', { level: 1, name: dish })).toBeVisible();
    await expect(page.getByTestId('recipe-line').filter({ hasText: 'Eggs' })).toContainText('You have:');
    await shot('recipes-2-saved');

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Recipes' }).click();
    await expect(card).toContainText('Can cook');
    const lines = sql(`select string_agg(i.name, ',' order by rl.position) from recipe r join recipe_line rl on rl.recipe_id = r.id join item i on i.id = rl.ingredient_id where r.name = '${dish}'`);
    console.log(`stored recipe lines: ${lines}`);
    expect(lines).toBe('Eggs,Leeks,Milk');
};
