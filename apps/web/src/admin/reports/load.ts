import { api } from '../../shared/api.ts';

export async function loadReport() {
    return (await (await api.api.main.reports.$get()).json()).report;
}

export async function loadLow(after: number, { left }: { left: number }) {
    const query = { left: String(left), after: String(after) };
    return (await (await api.api.main.reports.low.$get({ query })).json()).low;
}
