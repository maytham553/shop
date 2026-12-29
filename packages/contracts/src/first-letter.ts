export function firstLetter(name: string) {
    const visible = name.replace(/^[\p{Cc}\p{Cf}\s]+/u, '');
    const [first] = new Intl.Segmenter().segment(visible);
    return first?.segment ?? '';
}
