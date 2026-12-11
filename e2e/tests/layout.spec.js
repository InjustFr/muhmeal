import { test } from './support/test.js';
import { signIn } from './support/session.js';
import { expectCleanLayout } from './support/layout.js';

const PAGES = ['/', '/pantry', '/recipes', '/recipes/new', '/groceries', '/history', '/settings', '/credits'];

for (const path of PAGES) {
    test(`nothing is cut off on ${path}`, async ({ page }) => {
        await signIn(page);
        await expectCleanLayout(page, path);
    });
}
