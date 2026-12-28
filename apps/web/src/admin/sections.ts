import type { RouteObject } from 'react-router';
import type { IconName } from '../shared/icon.tsx';
import type { TextKey } from '../shared/locale.ts';

export interface Section {
    title: TextKey;
    icon: IconName;
    path: string;
    pages: RouteObject[];
}

export const sections: Section[] = [];
