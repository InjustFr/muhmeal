export default async ({ page, expect, shot, sql }) => {
    const menu = async (item) => {
        await page.getByRole('button', { name: 'Account menu' }).click();
        await page.getByRole('menu').getByRole('menuitem', { name: item }).click();
    };
    const localeCookie = async () => (await page.context().cookies()).find((c) => c.name === 'locale')?.value ?? 'none';

    await menu('Settings');
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await shot('settings-1-english');

    await page.getByRole('button', { name: 'Français' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await shot('settings-2-french');
    const french = await localeCookie();
    console.log(`locale cookie after Français: ${french}`);
    expect(french).toBe('fr');

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    const english = await localeCookie();
    console.log(`locale cookie after English: ${english}`);
    expect(english).toBe('en');

    await menu('Credits');
    await expect(page).toHaveURL(/\/credits$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible();
    for (const name of ['Fredoka', 'Nunito', 'Phosphor Icons', 'Reka UI', 'Vue', 'Vue Router', 'Vue I18n']) {
        await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
    }
    await shot('settings-3-credits');
    console.log(`language is a cookie, no database row: users ${sql('select count(*) from app_user')}`);
};
