import { api } from '../../shared/api.ts';

export async function loadReport() {
    return (await (await api.api.main.reports.$get()).json()).report;
}
