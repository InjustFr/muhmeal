import { reactive } from 'vue';
import { useApi } from './useApi.js';
import { useToast } from './useToast.js';

export function useGroceryTicks() {
    const api = useApi();
    const toast = useToast();
    const pending = reactive({});

    const view = (item) => ({ ...item, ticked: pending[item.id]?.ticked ?? item.ticked });

    async function tick(item, ticked) {
        if (pending[item.id]) {
            pending[item.id].ticked = ticked;
            return;
        }
        pending[item.id] = { ticked };
        let sent;
        try {
            while (pending[item.id].ticked !== sent) {
                sent = pending[item.id].ticked;
                await api.put(`/api/grocery-list/items/${item.id}/ticked`, { ticked: sent });
            }
        } catch (error) {
            toast.error(error.message);
            api.refreshAll();
        } finally {
            delete pending[item.id];
        }
    }

    return { view, tick };
}
