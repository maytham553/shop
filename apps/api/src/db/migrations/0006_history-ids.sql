SELECT setval('history_ids', (SELECT coalesce(max(id), 0) + 1 FROM price_changes), false);
