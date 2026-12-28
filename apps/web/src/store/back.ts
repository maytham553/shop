import { isPlainPress } from './plain-press.ts';
import { visitType } from './visit.ts';

// The mark stays with this step of the history. Later the same signs could mislead: a new tab gets a longer history too.
const isFromList =
    visitType() === 'navigate' && history.length > 1 && document.referrer.split('?')[0] === `${location.origin}/`;
if (isFromList) history.replaceState({ isFromList }, '');

document.getElementById('back')?.addEventListener('click', (event) => {
    const visit = history.state as { isFromList: boolean } | null;
    if (!visit?.isFromList || !isPlainPress(event)) return;
    event.preventDefault();
    history.back();
});
