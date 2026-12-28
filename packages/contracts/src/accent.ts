export const accentColors = {
    blue: '#1746c7',
    green: '#0b6b57',
    red: '#b3261e',
    orange: '#9a4a00',
    purple: '#7a2fb5',
    black: '#14161a',
} as const;

export type AccentColor = keyof typeof accentColors;
