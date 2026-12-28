export async function api(page, method, url, body) {
    return page.evaluate(async (request) => {
        const response = await fetch(request.url, {
            method: request.method,
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: request.body ? JSON.stringify(request.body) : undefined,
        });
        if (!response.ok) throw new Error(`${request.method} ${request.url} answered ${response.status}`);
        return response.status === 204 ? null : response.json();
    }, { method, url, body });
}

export async function discardOpenList(page) {
    if ((await api(page, 'GET', '/api/grocery-list')) !== null) await api(page, 'POST', '/api/grocery-list/put-away', { bought: [] });
}
