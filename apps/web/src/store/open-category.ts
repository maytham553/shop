const nextEdge = 44;

const row = document.getElementById('categories');
const tile = row?.querySelector('[aria-current]');
if (row && tile) {
    const [open, seen] = [tile.getBoundingClientRect(), row.getBoundingClientRect()];
    const isRtl = document.documentElement.dir === 'rtl';
    const hidden = nextEdge + (isRtl ? seen.left - open.left : open.right - seen.right);
    if (hidden > 0) row.scrollBy({ left: isRtl ? -hidden : hidden });
}
