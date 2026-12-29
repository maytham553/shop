export function withoutArticle(word: string) {
    return word.replace(/^ال(?=.)/, '');
}
