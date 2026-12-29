import type { Listing } from '@shop/contracts';
import { sql } from 'drizzle-orm';
import { categories, products } from './schema.ts';

export function matchesFilters({ category }: Listing) {
    if (category === undefined) return undefined;
    return sql`${products.categoryId} = any(array(
        with recursive below as (
            select ${categories.id} from ${categories} where ${categories.id} = ${category}
            union all
            select ${categories.id} from ${categories} join below on ${categories.parentId} = below.id
        )
        select id from below
    ))`;
}
