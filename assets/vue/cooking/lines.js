import { TWELFTHS_PER_UNIT } from '../pantry/quantity.js';

export const stepFor = (unit) => (unit === 'piece' ? TWELFTHS_PER_UNIT : 3);

export function lineFromIngredient(ingredient, amount = TWELFTHS_PER_UNIT) {
    return {
        ingredientId: ingredient.id,
        name: ingredient.name,
        unit: ingredient.unit,
        manual: ingredient.manual,
        stock: ingredient.stock,
        amount,
    };
}

export function linesFromRecipe(recipe) {
    const merged = new Map();
    for (const line of recipe.lines) {
        const source = line.variant ?? line;
        const next = lineFromIngredient(
            { id: source.ingredientId, name: source.name, unit: source.unit, manual: source.manual, stock: source.stock },
            source.manual || line.amount === null || source.unit !== line.unit || (line.optional && !line.covered) ? 0 : line.amount,
        );
        const seen = merged.get(next.ingredientId);
        if (seen) seen.amount += next.amount;
        else merged.set(next.ingredientId, next);
    }

    return [...merged.values()];
}

export function withIngredient(lines, ingredient) {
    if (lines.some((line) => line.ingredientId === ingredient.id)) return lines;

    return [...lines, lineFromIngredient(ingredient)];
}

export const usedOf = (lines) => lines.filter((line) => line.amount > 0).map((line) => ({ ingredientId: line.ingredientId, amount: line.amount }));

export const stockAfter = (line) => Math.max(0, line.stock - line.amount);

export const isShort = (line) => line.amount > line.stock;

export const ticks = (from, to, count) => Array.from({ length: count + 1 }, (_, index) => Math.round(from + ((to - from) * index) / count));
