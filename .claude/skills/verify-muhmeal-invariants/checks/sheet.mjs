import { readFileSync } from 'node:fs';
import { linesFromRecipe, usedOf } from '../../../../assets/vue/cooking/lines.js';

const sheets = JSON.parse(readFileSync(0, 'utf8')).map(({ text, view, planned }) => {
    const lines = linesFromRecipe(view);

    return { text, planned, used: usedOf(lines), short: lines.some((line) => line.amount > line.stock) };
});
process.stdout.write(JSON.stringify(sheets));
