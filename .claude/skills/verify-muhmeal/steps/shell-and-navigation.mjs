export default async ({ page, expect, shot, sql, session }) => {
    const suffix = Date.now().toString(36);
    const email = `fern-${suffix}@verify.test`;
    const main = page.getByRole('navigation', { name: 'Main' });

    await expect(page.getByRole('heading', { level: 1, name: 'Cook' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    for (const [tab, heading] of [['Pantry', 'Pantry'], ['Recipes', 'Recipes'], ['History', 'History'], ['Cook', 'Cook']]) {
        await main.getByRole('link', { name: tab }).click();
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
    await shot('shell-1-tabs');

    await main.getByRole('link', { name: 'Recipes' }).click();
    await page.getByTestId('recipe-card').first().getByRole('link').first().click();
    const recipe = await page.getByRole('heading', { level: 1 }).innerText();
    await main.getByRole('link', { name: 'Cook' }).click();
    await main.getByRole('link', { name: 'Recipes' }).click();
    await expect(page.getByRole('heading', { level: 1, name: recipe })).toBeVisible();
    console.log(`tab memory: Recipes reopened ${recipe}`);

    await page.getByRole('button', { name: 'Account menu' }).click();
    const accountMenu = page.getByRole('menu');
    for (const name of ['Settings', 'Credits', 'Sign out']) await expect(accountMenu.getByRole('menuitem', { name })).toBeVisible();
    await shot('shell-2-account-menu');
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(main).toBeVisible();
    const bottom = await main.evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    expect(bottom).toBe(844);
    await shot('shell-3-phone');
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/no-such-page');
    await expect(page.getByText('This page wandered off')).toBeVisible();
    await page.getByRole('link', { name: 'Back to the kitchen' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Cook' })).toBeVisible();
    await shot('shell-4-not-found-and-back');

    const fern = await session(`fern-${suffix}`, { email, name: `Fern ${suffix}` });
    await expect(fern.getByRole('heading', { level: 1, name: 'Cook' })).toBeVisible();
    const member = sql(`select account_id, email from app_user where email = '${email}'`);
    console.log(`stored new member (account|email): ${member}`);
    expect(member).toBe(`fern-${suffix}|${email}`);

    await fern.getByRole('button', { name: 'Account menu' }).click();
    await fern.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(fern.locator('input[name="username"]')).toBeVisible({ timeout: 30000 });
    console.log(`sign out ended on ${fern.url()}`);
};
