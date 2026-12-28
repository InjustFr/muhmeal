import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGroceryTicks } from './useGroceryTicks.js';

const api = { put: vi.fn(), refreshAll: vi.fn() };
const toast = { error: vi.fn() };

vi.mock('./useApi.js', () => ({ useApi: () => api }));
vi.mock('./useToast.js', () => ({ useToast: () => toast }));

const item = { id: 'row', ticked: false };

function slowPuts() {
    const calls = [];
    api.put.mockImplementation((url, body) => new Promise((resolve, reject) => calls.push({ body, resolve, reject })));

    return calls;
}

describe('useGroceryTicks', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('sends the untick once the tick is answered, and ends unticked', async () => {
        const calls = slowPuts();
        const ticks = useGroceryTicks();

        const first = ticks.tick(item, true);
        const second = ticks.tick(item, false);

        expect(calls.map((call) => call.body)).toEqual([{ ticked: true }]);
        expect(ticks.view(item).ticked).toBe(false);

        calls[0].resolve();
        await vi.waitFor(() => expect(calls).toHaveLength(2));
        expect(calls[1].body).toEqual({ ticked: false });
        expect(ticks.view(item).ticked).toBe(false);

        calls[1].resolve();
        await Promise.all([first, second]);
        expect(ticks.view({ ...item, ticked: false }).ticked).toBe(false);
        expect(ticks.view({ ...item, ticked: true }).ticked).toBe(true);
    });

    it('sends nothing more when the last tap is what was already sent', async () => {
        const calls = slowPuts();
        const ticks = useGroceryTicks();

        const done = ticks.tick(item, true);
        ticks.tick(item, false);
        ticks.tick(item, true);
        calls[0].resolve();
        await done;

        expect(calls).toHaveLength(1);
    });

    it('shows the error and refreshes when a request fails', async () => {
        const calls = slowPuts();
        const ticks = useGroceryTicks();

        const done = ticks.tick(item, true);
        calls[0].reject(new Error('offline'));
        await done;

        expect(toast.error).toHaveBeenCalledWith('offline');
        expect(api.refreshAll).toHaveBeenCalledOnce();
        expect(ticks.view(item).ticked).toBe(false);
    });

    it('still sends the untick when the tick before it fails', async () => {
        const calls = slowPuts();
        const ticks = useGroceryTicks();

        const done = ticks.tick(item, true);
        ticks.tick(item, false);
        calls[0].reject(new Error('offline'));
        await vi.waitFor(() => expect(calls).toHaveLength(2));
        expect(calls[1].body).toEqual({ ticked: false });

        calls[1].resolve();
        await done;
        expect(toast.error).toHaveBeenCalledWith('offline');
    });
});
