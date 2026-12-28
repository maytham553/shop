type Keys = Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

export function isPlainPress({ metaKey, ctrlKey, shiftKey, altKey }: Keys) {
    return !metaKey && !ctrlKey && !shiftKey && !altKey;
}
