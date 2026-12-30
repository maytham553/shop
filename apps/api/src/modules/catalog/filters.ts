import type { Listing } from '@shop/contracts';
import { and, eq, sql } from 'drizzle-orm';
import { categories, products } from './schema.ts';

export const isPublic = eq(products.kind, 'public');

export function matchesFilters({ category }: Listing) {
    return and(isPublic, category === undefined ? undefined : isInside(category));
}

function isInside(category: number) {
    return sql`${products.categoryId} = any(array(
        with recursive below as (
            select ${categories.id} from ${categories} where ${categories.id} = ${category}
            union all
            select ${categories.id} from ${categories} join below on ${categories.parentId} = below.id
        )
        select id from below
    ))`;
}
