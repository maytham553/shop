import type { App } from '@shop/api/app';
import { hc } from 'hono/client';

export const api = hc<App>('/');
