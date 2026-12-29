const row = document.getElementById('categories');
const tile = row?.querySelector('[aria-current]');
if (row && tile) {
    const [{ left, width }, seen] = [tile.getBoundingClientRect(), row.getBoundingClientRect()];
    row.scrollBy({ left: left + width / 2 - (seen.left + seen.width / 2) });
}
