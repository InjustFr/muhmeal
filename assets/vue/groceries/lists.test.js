import { describe, expect, it } from 'vitest';
import { boughtLine, boughtMax, boughtOf, boughtStep, followTicks, groupByLocation, prepareRows, stockAfterBuying } from './lists.js';

const item = (name, stock, extra = {}) => ({ id: name.toLowerCase(), name, stock, location: 'pantry', unit: 'piece', suggested: false, ...extra });

describe('prepareRows', () => {
    it('keeps the suggested items and the added ones', () => {
        const rows = prepareRows([item('Milk', 3, { suggested: true }), item('Rice', 24), item('Salt', 24)], ['salt']);

        expect(rows.map((row) => row.name)).toEqual(['Milk', 'Salt']);
    });

    it('puts what is out first, then sorts by name', () => {
        const rows = prepareRows([
            item('Cheddar', 3, { suggested: true }),
            item('Yoghurt', 0, { suggested: true }),
            item('Apples', 6, { suggested: true }),
            item('Zucchini', 0, { suggested: true }),
        ], []);

        expect(rows.map((row) => row.name)).toEqual(['Yoghurt', 'Zucchini', 'Apples', 'Cheddar']);
    });

    it('does not change the list it is given', () => {
        const all = [item('B', 0, { suggested: true }), item('A', 0, { suggested: true })];

        prepareRows(all, []);

        expect(all.map((row) => row.name)).toEqual(['B', 'A']);
    });
});

describe('groupByLocation', () => {
    it('groups by place in the usual order and drops empty places', () => {
        const groups = groupByLocation([
            { name: 'Peas', location: 'freezer', ticked: false },
            { name: 'Milk', location: 'fridge', ticked: false },
        ]);

        expect(groups.map((group) => group.location)).toEqual(['fridge', 'freezer']);
    });

    it('sinks the ticked rows to the bottom of their group', () => {
        const [group] = groupByLocation([
            { name: 'Apples', location: 'fridge', ticked: true },
            { name: 'Milk', location: 'fridge', ticked: false },
            { name: 'Butter', location: 'fridge', ticked: false },
            { name: 'Eggs', location: 'fridge', ticked: true },
        ]);

        expect(group.rows.map((row) => row.name)).toEqual(['Butter', 'Milk', 'Apples', 'Eggs']);
    });

    it('sorts rows that have no ticked flag by name', () => {
        const [group] = groupByLocation([{ name: 'Rice', location: 'pantry' }, { name: 'Flour', location: 'pantry' }]);

        expect(group.rows.map((row) => row.name)).toEqual(['Flour', 'Rice']);
    });
});

describe('boughtLine', () => {
    it('starts at one unit', () => {
        expect(boughtLine({ itemId: 'a', name: 'Milk', unit: 'carton', location: 'fridge', stock: 3 })).toEqual({ itemId: 'a', name: 'Milk', unit: 'carton', location: 'fridge', stock: 3, amount: 12 });
    });

    it('never starts above 999 units in stock', () => {
        expect(boughtLine({ id: 'c', name: 'Salt', unit: 'box', location: 'pantry', stock: 11988 }).amount).toBe(0);
    });

    it('takes the id of an item as well as the id of a list item', () => {
        expect(boughtLine({ id: 'b', name: 'Chives', unit: 'piece', location: 'fridge', stock: 0 }).itemId).toBe('b');
    });
});

describe('stockAfterBuying', () => {
    it('adds what was bought to the stock', () => {
        expect(stockAfterBuying({ stock: 3, amount: 12 })).toBe(15);
    });

    it('stops at 999 units', () => {
        expect(stockAfterBuying({ stock: 11988, amount: 12 })).toBe(11988);
    });
});

describe('followTicks', () => {
    const item = (itemId, ticked) => ({ itemId, name: itemId, unit: 'piece', location: 'fridge', stock: 0, ticked });
    const amounts = (lines) => lines.map((line) => [line.itemId, line.amount]);
    const listed = followTicks([], [item('a', true), item('b', true), item('c', false)]);

    it('lists the ticked items once and keeps typed amounts, zero included', () => {
        const typed = listed.map((line) => ({ ...line, amount: line.itemId === 'a' ? 0 : 6 }));

        expect(amounts(followTicks(typed, [item('a', true), item('b', true), item('c', true)]))).toEqual([['a', 0], ['b', 6], ['c', 12]]);
    });

    it('drops a ticked line once unticked or removed from the list, and brings it back at the default', () => {
        const typed = listed.map((line) => ({ ...line, amount: 6 }));
        const left = followTicks(typed, [item('a', false)]);

        expect(left).toEqual([]);
        expect(amounts(followTicks(left, [item('a', true)]))).toEqual([['a', 12]]);
    });

    it('keeps a line added by hand, even after its item is ticked and unticked', () => {
        const added = [boughtLine(item('c', false))];

        expect(followTicks(followTicks(added, [item('c', true)]), [item('c', false)])).toEqual(added);
    });
});

describe('boughtStep and boughtMax', () => {
    it('steps by one whole unit, containers included', () => {
        expect([boughtStep({ unit: 'piece' }), boughtStep({ unit: 'jar' })]).toEqual([12, 12]);
    });

    it('leaves room up to 999 units', () => {
        expect(boughtMax({ stock: 11976 })).toBe(12);
    });
});

describe('boughtOf', () => {
    it('sends the items bought above zero', () => {
        expect(boughtOf([{ itemId: 'a', amount: 12 }, { itemId: 'b', amount: 0 }])).toEqual([{ itemId: 'a', amount: 12 }]);
    });
});
