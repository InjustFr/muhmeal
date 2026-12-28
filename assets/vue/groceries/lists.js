import { LOCATIONS } from '../pantry/locations.js';
import { MAX_TWELFTHS, TWELFTHS_PER_UNIT } from '../pantry/quantity.js';

const byName = (a, b) => a.name.localeCompare(b.name);
const tickedLast = (a, b) => Number(a.ticked === true) - Number(b.ticked === true);

export function prepareRows(items, extraIds) {
    const extras = new Set(extraIds);

    return items
        .filter((item) => item.suggested || extras.has(item.id))
        .sort((a, b) => Number(b.stock === 0) - Number(a.stock === 0) || byName(a, b));
}

export function groupByLocation(rows) {
    return LOCATIONS
        .map((location) => ({ location, rows: rows.filter((row) => row.location === location).sort((a, b) => tickedLast(a, b) || byName(a, b)) }))
        .filter((group) => group.rows.length > 0);
}

export function boughtLine(source) {
    return {
        itemId: source.itemId ?? source.id,
        name: source.name,
        unit: source.unit,
        location: source.location,
        stock: source.stock,
        amount: Math.min(TWELFTHS_PER_UNIT, MAX_TWELFTHS - source.stock),
    };
}

export function followTicks(lines, items) {
    const ticked = items.filter((item) => item.ticked);
    const tickedIds = new Set(ticked.map((item) => item.itemId));
    const kept = lines.filter((line) => !line.fromTick || tickedIds.has(line.itemId));
    const listed = new Set(kept.map((line) => line.itemId));

    return [...kept, ...ticked.filter((item) => !listed.has(item.itemId)).map((item) => ({ ...boughtLine(item), fromTick: true }))];
}

export const boughtStep = () => TWELFTHS_PER_UNIT;

export const boughtMax = (line) => MAX_TWELFTHS - line.stock;

export const stockAfterBuying = (line) => Math.min(MAX_TWELFTHS, line.stock + line.amount);

export const boughtOf = (lines) => lines.filter((line) => line.amount > 0).map((line) => ({ itemId: line.itemId, amount: line.amount }));
