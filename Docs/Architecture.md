# Code structure

Status: agreed (2026-12-28).

## Structure

One repository (pnpm workspaces):

```text
apps/
  api/            Hono: all shop logic, and the only part that reaches the database
    seed/           sample data for development
    dev/            the development server, with a test sign-in that production never imports
    src/
      modules/
        catalog/    products, their options, categories and search
        inventory/  stock entries and cost
        orders/     orders, their states and the cart link
        users/      users, roles, bans and sessions
        expenses/   what the shop pays that is not for goods
        reports/    reports
        settings/   shop settings
      auth/         Google sign-in, the cookie and the check on every request
      pictures/     checking and resizing pictures, and the storage they go to
      db/           connection and migrations
  web/            React with Vite: served by api itself, with no second server
    src/store/      customer screens, rendered on the server, in a small separate bundle
    src/admin/      admin screens, static files
    src/shared/     pieces that both use
    src/dev/        a page that shows every piece, in development only
  mobile/         later
packages/
  contracts/      Zod schemas for requests and responses, enums and error codes
  locales/        ar.json and en.json
```

Inside each module:

```text
orders/
  index.ts        the module's only door
  routes.ts       checks input and calls the logic
  orders.ts       the logic
  schema.ts       the module's tables
```

Tests live in `apps/api/test/`, and each file is named after its module. Tests of interface logic live in `apps/web/test/`.

## Rules and their sources

The sources were read on 2026-12-28. A rule without a source belongs under "Our own decisions".

### Boundaries

1. **One backend application split into modules, not microservices.** [Fowler: MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html), [Shopify](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
2. **Split by domain (orders, stock), with layers inside each module.** [Fowler: PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html)
3. **Each module has one public door (`index.ts`), and there are no circular imports.** [Shopify](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
4. **A module reaches only its own tables. Everything else goes through the owner's door.** The only exception: a `schema.ts` may import another module's `schema.ts` to define a foreign key, never to query. A door may also give a piece of SQL that another module puts in its own query, when the ids would be too many to carry: the owner of the table still writes everything that names it. Only `orderCost` and `lowVariants` in `inventory` do this. [Jovanović: Data Isolation](https://milanjovanovic.tech/blog/modular-monolith-data-isolation), [Shopify](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
5. **A program checks the boundaries in CI.** [dependency-cruiser](https://github.com/sverweij/dependency-cruiser)
6. **One routes file per resource, mounted with `app.route()`, and input checked at the handler.** [Hono: Best Practices](https://hono.dev/docs/guides/best-practices)
7. **API types reach the interfaces from the code itself, with `strict` on both sides.** [Hono: RPC](https://hono.dev/docs/guides/rpc)

### Data

8. **Money is a whole number in the currency's smallest unit.** 19.99 dollars is stored as 1999. The number of decimals comes from the currency code through `Intl.NumberFormat`: 2 for the dollar, 0 for the Iraqi dinar, 3 for the Kuwaiti dinar. The API asks for it once, when the currency is chosen, and saves it with the shop. It locks together with the currency. Nothing asks again, because browsers disagree (Safari gives the dinar 3) and a Node update could change the answer and shift every stored amount. Conversion happens in two places only: the input field and the display. The currency locks after the first product. [Stripe: Currencies](https://docs.stripe.com/currencies)
9. **Time is `timestamptz`, stored in UTC and shown in the shop's time zone.** [PostgreSQL: Date/Time](https://www.postgresql.org/docs/current/datatype-datetime.html)
10. **Stock entries are never edited. A correction is an opposite entry.** [ERPNext: Immutable Ledger](https://docs.frappe.io/erpnext/immutable-ledger-in-erpnext)
11. **Confirming an order is one transaction that locks the variants with `FOR UPDATE`, in a fixed order to prevent deadlocks.** [PostgreSQL: Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
12. **Repeating the operation does not repeat the order: the cart code is a unique key.** [Stripe: Idempotent requests](https://docs.stripe.com/api/idempotent_requests), [PostgreSQL: Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
13. **Search that forgives mistakes uses `pg_trgm`.** [PostgreSQL: pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html)

### Security

14. **Every route is closed by default, and permission is checked on the server on every request.** [OWASP: Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) Without a session the answer is 401. With an insufficient role it is 404, as if the route did not exist (our decision).
15. **We define what is accepted and reject the rest, always on the server.** [OWASP: Input Validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
16. **All queries are parameterized.** [OWASP: SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)
17. **Google sign-in uses a ready library and verifies the signature, `aud`, `iss` and `exp`. The email is for adding someone in advance, and the permanent id is `sub`.** [Google: Verify ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
18. **A session is a random meaningless token. Its data is in the database, and the cookie is `HttpOnly` and `Secure`. No token goes in `localStorage`.** [OWASP: Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
19. **`SameSite=Lax` with a CSRF check.** The same source prefers `Strict`, but that stops the session from being sent when the order link is opened from WhatsApp, so the staff member would look signed out. The check covers what a page elsewhere can send without asking the browser. Anything else, such as a picture upload with its type, needs a CORS permission that we never give.
20. **Configuration and secrets live in environment variables, not in code.** [12factor: Config](https://12factor.net/config)

### Interfaces

21. **An error returns a fixed code that the interface reads and translates.** The shape comes from [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html). Translating in the interface is our decision.
22. **`dir` goes on the html element, and CSS uses start/end.** [W3C: Structural markup and RTL](https://www.w3.org/International/questions/qa-html-dir)
23. **The products and product pages arrive as complete HTML from the server, with a canonical link.** [Google: JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
24. **Each product has structured data with its price and availability.** [Google: Product structured data](https://developers.google.com/search/docs/appearance/structured-data/product) A product with the price 0 has none, because 0 means free. The first page has the shop's name, address and logo. Nothing is written there that the shop did not say.

### Simplicity and testing

25. **We do not build for an expected need. We build when it arrives.** [Fowler: Yagni](https://martinfowler.com/bliki/Yagni.html)
26. **Stock and order tests run on a real PostgreSQL.** [Docker: Testing with Real Dependencies](https://www.docker.com/blog/testcontainers-testing-with-real-dependencies/). The source is the company that makes the tool, and the argument applies to us because we rely on `FOR UPDATE` and `pg_trgm`.

### Our own decisions

These have no source. The reason is given:

- An enum is text without a database constraint: adding a value needs no migration. The price is that the database does not reject a wrong value, so the check is in the API alone.
- `web` never calculates an authoritative price or stock: one number from one place.
- Order state transitions live in one place: adding a state is one change.
- One JSON file per language, and a missing text appears in English: adding languages stays easy.
- Security in proportion: we take every protection that costs a line or a setting, and leave what complicates use or code without a clear risk to a small shop.
- No Redis, queue service or search service: one shop does not need them.
- Every new dependency has its reason stated in the PR.
- The skill before a PR completes the automatic check and does not replace it.

### A known cost

Vite describes its SSR interface as low level and meant for library authors, although many applications are built on it directly ([Vite: SSR](https://vite.dev/guide/ssr)). We accept it for the store only.

How the store is rendered:

- `renderStore` in `apps/web/src/store/server.tsx` turns a request into a complete page. It reads its data through the `/api/public/` routes, inside the same process, so a page cannot show more than those routes answer.
- `apps/web/store/` holds three HTML templates: `page.html`, `product.html` with the script of the product page, and `cart.html` with the script of the cart. Small scripts without React do the rest: `cart-count.ts` for the number on the cart icon, `more-products.ts` for the list, `open-category.ts`, which moves the row of categories when the open one does not fit, and `back.ts` for the arrow in the header. Vite writes the names of the built files into them.
- In production, `src/web.ts` in the API loads the built `renderStore` from `apps/web/dist/server`. In development, a plugin in `apps/web/vite.config.ts` calls the same function from its source, and every edit reloads the page. `pnpm build` makes both the browser files and the server file. `src/start.ts`, the start of production, opens the store once and stops with a message if the build is missing or too old to work.
- The cart is drawn in the browser alone, because the server never knows it. The product view also runs there, to add to the cart and to change the color and value without loading a page. Its data is in `data-island`, so everything there is public. Each color and value is also an ordinary link to its variant, which works before the script arrives.
- `more-products.ts` opens the address of the "More products" link when the end of the list is two screens away, and moves the products of that page into this one. So the server draws every product, and the link still works without JavaScript and for search engines. A product that is already in the list is skipped. After a lost connection the customer continues with "Try again".
- Going back to the list returns to the same place. The script saves the list and the position in `history.state`, which belongs to that one step of the history. If the browser did not keep the page in memory, the saved list replaces the first products, because Safari alone returns only as far as the first page is long. A saved list is used for one hour. A reload starts at the top with new products. If the list is too large for the browser to save, only the way back is lost. 1,000 products take about 1 MB.
- The arrow in the header goes one step back when the customer came from the list or a search, and otherwise opens the first page. `back.ts` marks this in `history.state` when the page first opens, so code that changes the address must keep `history.state`.
- The browser keeps the price text that the server wrote, because browsers write some currencies differently.
- A page is never cached, in the store or the admin. A file with a hash in its name, and the font, are kept forever, so a new font file needs a new name. An error of the API or a missing file is `no-store`, because Cloudflare keeps a 404 for hours when the address ends like a file.

## Import direction between modules

Nothing is imported against this direction, not even a type. The only exception: a `schema.ts` may import another module's `schema.ts` in any direction, for `.references()` only and never for a query. The table is repeated in `.dependency-cruiser.cjs`, which checks it:

```text
settings, users, inventory   import no module
catalog                      ← inventory, settings, users
orders                       ← catalog, inventory, settings, users
expenses                     ← settings, users
reports                      ← all of them
auth                         ← users
```

How the hard cases are solved:

| Case | Solution |
| --- | --- |
| Product list with stock left and wholesale price | `catalog` reads its products, asks `inventory` about the variant ids and returns one response |
| Stock-in and corrections | The routes are in `catalog`: it checks that the variants belong to the product and locks them, then calls `inventory` |
| Product history | `catalog` merges price changes with stock-ins, entries and wholesale corrections from `inventory`. All of them take their id from the `history_ids` sequence in `src/db/history.ts`, so the newest has the highest id and `?before=<id>` works as in every list. The order number is stored in the entry |
| Search | One function in `catalog`, `findProducts`, for customers and staff. Staff details are added after it |
| Currency lock | Adding a product, a service or an expense calls `lockCurrency(tx, currency)` in its own transaction, with the currency of the form, so the form sends that currency. A price typed before a currency change is refused with `currency_changed`. `settings` never asks about products |
| Confirming an order | `catalog` locks the variants and returns price and name, then `inventory` deducts, in one transaction opened by `orders`. `lockVariants` in `catalog` takes the locks |
| Order profit | `orders` asks `inventory` for the cost of the orders |
| Staff names | From `users`, by id |
| Ending sessions | `endAllSessions` in `users`, called by "Sign out of all devices" and by lifting a ban, in the same transaction. A ban only sets `banned_at` and keeps the sessions: the check on every request stops the person, and the session is how it can answer "Account not found." |

Lock order everywhere: the order row, then the category row, then the product row, then the variants in ascending id. Quantities are read after the lock, in a separate statement. The product row is locked only to edit, delete or restore it, with `for no key update`, so a new row that points to the product does not wait.

## Fixed decisions

These are hard to change after building, so no feature decides them again.

### Ids and links

- All ids are whole numbers and are never reused. Each variant (a color with a value) has one id across the whole shop.
- Cart link: `/admin/new?c=<code>&i=57x2,61x1`, meaning variant id then quantity.
- Product page `/products/12`, variant label `/products/12?v=57`, order from the invoice `/admin/orders/1042`.
- `label-link.ts` in `contracts` is the only place that writes and reads the link of a label. It reads the end of the text only, so it also understands what a USB reader types on an Arabic keyboard, and labels that were printed before the shop changed its domain.
- `plainCode` in `contracts` writes every barcode in one form, for saving and for searching: digits 0-9, no spaces, and a 13-digit code that starts with 0 loses it, because some readers give a UPC-A code 12 digits and others 13.
- The order number is its row id, starting at 1001. Gaps are fine.
- The cart code is 12 random characters and is unique across orders, including cancelled ones. A manual order also has a code, created when the screen opens, which prevents a double press.
- The maximum is 20 pieces per variant and 30 variants per cart, `cartLimits` in `contracts` next to the link code. It does not apply to orders entered by staff.
- `cart-link.ts` in `contracts` writes and reads the link, without zod. `readCartLink` takes a `URLSearchParams`, never throws, and gives the code and lines, or null for a missing or repeated `c` or `i` and for any value outside the limits. Other parameters are ignored.

### Product and variants

- Four tables: the product, its colors (optional name, with the picture), its values, and its variants (color, optional value, barcode).
- A simple product has one color without a name. Naming it later changes neither the variant id nor its quantity.
- Adding the first value gives it to the existing variants. Later values make new variants.
- Deleting a color or value hides its variants with their quantities, and restoring brings them back. Adding the same deleted one again restores it. If several have that name, the one that was live before the edit returns, or else the one deleted last. The last color cannot be deleted.
- Two live colors, or two live values, cannot have the same name. Names are compared without outer spaces and letter case. Renaming one to the name of a deleted one keeps both ids, and the deleted one cannot return while its name is used.
- `products.kind` is `public` or `hidden`, which says who sees a product, or `service`. Hiding is a change in the product form, so it raises the `version` and touches nothing else. Existing products are `public`.
- `isPublic` in `filters.ts` is the condition of everything a customer sees: the list, the search, the cart, the sitemap and the categories that show. `getPublicProduct` checks the same on the row it reads. What the staff use has no such condition, so an order link that was sent before still opens with the product.
- The barcode belongs to the variant and is unique among those not deleted.
- `variants.deleted_at` is calculated, never set by hand: a variant is live only when its product, color and value are. `matchVariants` in `catalog` does it after every change, so restoring one never shows what another still hides.
- A product whose last value is deleted gets a variant without a value for each color. That variant hides again when a value is live.
- An edit sends every color and value of the product, with `deleted` for each, and the `version` that was opened. If the product changed since, the answer is 409 `product_changed` and nothing is saved.
- Every product except a service needs a picture, and a new product gets its id from the upload of the first one. The API accepts only an id that the sequence has already given. Sending a product twice answers 409 `product_exists`, and the form says that it is already saved.
- Barcodes are sent by variant id, so a product added with several variants gets its barcodes in the edit screen.

### Services

- A service is a row in `products` with the kind `service` and no `price`, one color without a name whose `picture` is empty, and one variant. So search, order lines, deleting and restoring need no second path. `Picture` in the web app draws the grey picture for an empty path, and for a category without a picture.
- `POST /api/main/services`, and `GET` and `PUT /api/main/services/:id`, add, read and rename one. Deleting and restoring use the routes of the product. Renaming has no `version`: the last save counts, like the name of a category.
- `isGoods` in `catalog` is the only test for "not a service". `findGoods` answers 404 for a service, so the product page, its history, its edit, stock-in, counts and the public product refuse it. No request can change the kind to `service` or back.
- A service is never public, because `isPublic` accepts only the kind `public`.
- The routes that give variants for a sale answer `price: null` and `left: null` for a service. `orders` takes the price that was sent for it, for a new order and for an edit, and never answers `price_changed`.
- `onlyGoods` in `orders` removes the services before `sell` and `takeBack`, so a service never has a stock entry and costs 0. It asks `catalog` for the kind, also of a deleted service.
- In the order screen, `typedPrice` in `draft.ts` holds the price apart from the variant, so reading the variants again never replaces it. `allPriced` is false until every service has a price, and the screen then shows no sums.
- The lines stand outside the order form, so the price field names the form with the `form` attribute. The browser then refuses to confirm an empty or unclear price and returns to the field. Enter in it only leaves the field, because it must not confirm the order.

### Categories

- One table in `catalog`: `categories` with name, `parent_id` (empty at the top), position and an optional `picture`. A product has an optional `category_id`. `categoryLevels` in `contracts` is the maximum depth, 3.
- The address is `/?category=3`, and the next page is `/?category=3&before=<id>`. An unknown, deleted or empty category answers 404. The store page gets only the tiles of its row and the categories above the open one, never the whole tree. While searching, the tiles are the same and keep the text. They do not say which categories hold a result, because that is one search for each tile.
- For search engines, the title is the category and the shop, with the category above it between them when there is one, because a name may be used in two places. The `h1` is the category, and the shop's name in the header is then no heading. The description is one text with the names of the category and the shop. The preview picture is the category's, or else the logo. The sitemap holds the categories that answer 200, without their next pages.
- A recursive query gives the ids of a category and everything below it, and the list compares with them as an array: `category_id = any(array(select id from below))`. With `in (select ...)` PostgreSQL compares each product with each category one by one.
- Measured on a development Mac with 10,000 products and 411 categories on 3 levels: a page takes 0.2 ms, and 2.1 ms for a category whose few products are the oldest. With `in` the last one takes 52 ms. So `category_id` has no index.
- Every opening of the store's list also asks which categories hold products, because an empty one does not show. This counts all the public products: 1.3 ms with 10,000 products and 434 categories. The whole first page then takes about 4 ms more on the server than before the categories, and 1 kB more after compression, with 13 tiles.
- A unique index on the parent and the name, without letter case, refuses the same name twice in one place, also at the top. The answer is 409 `category_exists`.
- Every change of the tree runs in one transaction that starts with `lock table categories in share row exclusive mode`, and then checks the depth and that a category does not move inside itself. Without the lock, two people who move two categories into each other at the same moment make a loop. The lock does not stop reading, or saving a product.
- A change of a category carries a place only when the person chose one in the form: `place` with the category above and the one before it. So a form that was open for a long time saves a new name, and does not undo a move that someone else made. The name and the picture have no such check, and the last save counts: a category has no `version`, because few people change it and nothing else depends on its name.
- A request to delete a category carries the number of live products that the question showed, 0 for none. In one transaction, the API locks the category's row, empties `category_id` of all its products, deleted ones too, and counts the live ones that it changed. If the number is different, or if another category is inside, everything is rolled back and the answer is 409 `category_changed`. Counting before unlinking would miss a product that is restored at that moment.
- Unlinking raises the `version` of the product, so a product form that is open answers 409 `product_changed`. Saving a new product, or moving one, into a category that was deleted meanwhile answers 409 `category_changed`. The form then loads the categories again.
- Saving a product locks its new category before the product, because deleting a category takes them in this order too.

### Stock

- Batch: product, wholesale price per piece, note. One stock-in for several variants is one batch.
- Entry: batch, variant, kind, signed quantity, order number. Insert only. The quantity is calculated, never stored in a column.
- Correcting a wholesale price changes the batch price alone, and the old one is kept in its own table.
- `inventory` does not lock variants. Whoever calls `addStock`, `sell`, `takeBack` or `correctCounts` first locks the variants in the same transaction, and `inventory` then reads the quantities. A stock-in and a count correction lock all variants of the product, not the product row, and do not change its `version`.
- Orders use three functions. `sell(tx, { orderNumber, userId, lines })` takes from the oldest batches, or throws `not_enough_stock` and writes nothing. `takeBack` receives the same and returns to the batches the order took from. It throws the same error for more than the order still holds. `orderCost(db, orderNumber)` is the cost of one order at today's corrected prices, as SQL inside the query of `orders`. It is 0 for an order without entries.
- A stock-in carries a `code` made when its screen opens. The same code again answers 409 `stock_exists`.
- A count correction sends the recorded number the person saw beside the counted one. If the recorded one is no longer true, the answer is 409 `count_changed` and nothing is saved.
- An edit that would hide variants with pieces answers 409 `pieces_hidden`, and the form asks. Sending it again with `hidePieces` saves it. The warning is only for pieces that leave the count in this save. Example: Red is deleted, then size 45, then Red is restored. The pieces of Red 45 stay hidden without a new warning, and return when 45 is restored.
- The limits are 100,000 pieces in one line and 10,000,000,000 smallest units in one price, so the cost of a line stays far below the largest safe whole number.
- Oldest first, by batch time then id. A partial return starts from the last batch taken from.
- An upward count correction is attached to the variant's latest batch, or else the product's latest batch. If there is no batch it is refused, and a stock-in is required.

### Orders

- Each line saves the product name, the variant label and the unit price at the time of sale, so old invoices do not change when a name changes.
- When editing a "new" order, an existing line keeps its price and an added line takes today's price.
- Three tables: the order, its lines and its history. Who created an order and when are only in the history, in its first entry, of kind `created`. A direct sale is paid from that moment, so it has no other entry for it. The number of an order is `id` in `orders` and `order_number` in every other table.
- The order saves the goods price after discount and the delivery fee. The discount, the total, the cost and the profit are calculated by `getOrder`. Cost and profit are only in the answer to the main role, and not for a cancelled order.
- `confirmOrder` saves the order first, so a second press with the same code waits and then gets the number of the saved order with `repeated: true`. The order page then says that it is already confirmed. After that it locks the variants, checks them, and calls `sell`.
- The screen sends the unit price it showed for each line. A price that is no longer true answers 409 `price_changed`, a deleted variant 409 `product_deleted`, and too many pieces 409 `not_enough_stock`. Nothing is saved. The screen then reads its variants again and marks each line. The discount stays, and the person confirms the new total.
- A discount larger than the goods, after a product is removed, leaves the price empty until the person types it.
- `GET /api/products/variants?ids=57,61` gives name, price, picture and quantity left for chosen variants, also deleted ones. `GET /api/products/variants/search?q=` gives the live variants of the found products, each in its own row.
- A phone number has 6 to 15 digits after the zeros at its start. It is saved with digits 0-9 and an optional `+` at its start (`00` becomes `+`). Search leaves out `+` and the zeros at the start, and matches when one number holds the other, so `0770…` and `+964770…` find each other. An order with that exact number comes first.
- `newOrderCode()` in `contracts` makes the code of a cart or an order. It is in its own file, without zod, so the store can use it.
- The order screen opens in five ways, decided by `loadNewOrder`: without a link, or with one that is good, short, broken or used. A link has `c` or `i` in the address. It is broken when `readCartLink` refuses it or the shop never had one of its variants. A broken link starts an empty delivery order with a new code, never the code of the link, because that one may belong to another order.
- `GET /api/orders/code/:code` gives the order that has a code, with who confirmed it and when, or `order: null`. It is asked before the products are read, so a used link shows "already confirmed" whatever happened to its products. A cancelled order still holds its code.
- `canSell` in `draft.ts` alone decides which lines count. A line that is sold out or deleted is not counted in the goods price, and the order cannot be confirmed until the person removes it. The screen checks this itself: if the piece came back in the meantime, the API would accept it at a price that leaves it out.
- `steps.ts` in `orders` holds the only list of allowed state changes: from, to, the roles, and a condition when there is one. `getOrder` answers with `steps`, the states this person can choose now, and `editable`. The screen shows only those buttons.
- An order has a `version`, like a product. Changing the state and editing send the version that was opened, lock the order row, and raise it. An old version answers 409 `order_changed`, so a second press writes nothing. A step that is closed answers 409 `step_refused`. Each change writes one row in the history: the new state, or `edited`, with the old and new goods price when it changed.
- A paid order can be cancelled while the time is before its last payment + `cancelDays` × 24 hours. The last payment is the newest history row of kind `created` or `paid`, because a direct sale is paid when it is created.
- An edit sends all lines. A line that the order already holds keeps its saved name and price, also with a larger quantity, and the sent price is only compared. A deleted product can stay or go down, not up. The differences go to `sell` and `takeBack`.
- A line removed by an edit stays in `order_lines` with quantity 0, because nothing is deleted. `listLines` in `orders` is the only function that reads lines, and it leaves these out. Adding the product in a later edit takes today's price.
- While editing, `withHeldPieces` in `draft.ts` gives a variant the saved price of its line and adds the pieces that the order already holds to the quantity left. So `canSell` and the quantity limit need no case for editing.
- The order kind is stored: `direct` or `delivery`. Only a delivery order can return from "Paid".
- What the delivery company owes is every `delivered` order at its saved price, without the fee. `readOwed` counts it in the database, for the settlement and for the report. The list on the screen is the ordinary one, page by page.
- `POST /api/main/orders/owed` also answers with a `proof`: a hash of the id and version of every delivered order. `POST /api/main/orders/payments` sends the proof back with the orders that the person excluded and the count and total that the screen showed. All the others move to `paid`. It locks the delivered orders by ascending id, compares the proof, moves them, and compares the count and total that moved. If any delivered order changed, arrived or left since the screen was read, it answers 409 `order_changed` and nothing moves.
- The id of a payment is one of its history rows. The others are found by the same person and the same `at`, which is the start of the transaction (`now()`). So never change that default to the time of the statement. "Undo" returns all orders of the payment, or none when one of them has a later history row.
- `moveOrders` is the only function that writes a state, for one order or many. It takes its step from `steps.ts` and writes the history in the same statement. "Paid" writes the history kind `paid`, and the return from it writes `unpaid`.
- The settlement screen selects every order except those the person unselected. It remembers these, with their prices, until a complete reload, also after a payment, so opening an order and coming back never selects an unpaid one. The server says which of them are still delivered, because their rows may not be loaded. When the total was loaded again, the button waits a second, because it may be new.
- Orders and returns can read a deleted variant. Lists, search and new sales do not show it.

### Reports

- `GET /api/main/reports` calculates every number from the data on each request. Nothing is stored or cached by day.
- All its reads run in one read-only `repeatable read` transaction, because an order that is cancelled between two of them could show its sale without its cost.
- `getPeriodStarts` in `settings` gives the start of today, of this and last month, and of this and last year in the shop's time zone, and every number uses these five moments. Last month ends where this month starts, and last year where this year starts. Where a clock goes back over midnight, as in Havana, the day starts at the second midnight, so one hour a year counts on the day before.
- The database adds up, and only the sums reach the code. `sumSales` in `orders` gives sales, profit and number of orders for each person in one period: every order that is not cancelled, on the date and for the person of its `created` row. The totals are the sum of these rows. Profit uses `orderCost`, as the order page does.
- Losses come from `sumLosses` in `inventory`: the `fix` entries at today's price of their batch, on the date of the entry. A downward entry adds and an upward one takes away. So a mistake of last month that is corrected this month gives a number below zero this month.
- "Running low" lists every live variant with `lowStock` pieces or fewer. A variant that never had a stock entry is not in it. `listLow` in `catalog` gives 25 at a time, the fewest pieces first and then by variant id. The request for the next rows carries the id and the quantity of the last row as the screen showed it, so a sale or a stock-in of that row in the meantime does not end the list. While somebody scrolls, a variant whose quantity changes can appear twice or not at all. Opening the report again corrects it.
- With 300,000 orders and 980,000 entries, 100,000 of the orders in these two months, and 20,000 low variants, the report takes about 0.6 s on a development Mac, and about 0.8 s as the first request after a restart of PostgreSQL. The next low variants take about 0.07 s, measured with 50 rows at a time. So the dates have no index. This was measured before the report had years.
- `readPeriod` in `reports` reads the sums of one period and calculates `net`: profit less losses less expenses. The screen calculates nothing. The staff have no years.
- With 50,000 orders in each of two years, two lines in each order, and 2,000 expenses, the report takes about 0.45 s on a development Mac, and 0.55 s as the first request after a restart of PostgreSQL. Without the years it takes 0.11 s. So the years are calculated like the rest, and no total is saved.

### Expenses

- One table, `expenses`. A row holds everything that can happen to it: who entered it and when, and who cancelled it and when. There is no route for editing.
- `paid_on` is a `date`, not a moment, and travels as the text `2026-12-30`. The periods of the report start at moments, so `sumExpenses` turns each start into a date in the shop's time zone, in PostgreSQL. In UTC, the first of the month in Baghdad falls in the month before.
- PostgreSQL also decides what today is, and a later day answers 400 `invalid_input`. The form offers the same day from the clock of the device and the shop's time zone. A day before `2000-01-01` is refused too, because a year typed as 26 would be in no period of the report.
- An expense carries a `code` made by its form. The same code again answers with the saved expense, whatever else was sent.
- Cancelling writes only when nobody cancelled before, and answers with the row as it is. The screen puts this row in its place in the list, so a person who scrolled far does not lose the place.

### Stored values

- Product kind: `public`, `hidden`, `service`.
- Order state: `new`, `out`, `delivered`, `paid`, `cancelled`.
- Role: `main`, `sales`. Entry kind: `in`, `sale`, `return`, `fix`.
- Money is `bigint` and quantity is `integer`.
- The time zone is stored by name (`Asia/Baghdad`), and day limits are calculated in PostgreSQL.
- Emails are lowercase. The name comes from Google at first sign-in, and the email is shown until then.

### Search

- One rule makes a text simple, the database function `simple_text`: small letters, one form of each Arabic letter (Persian پ چ گ ڤ become ب ج ك ف), digits 0-9 without a thousands comma or dot, no diacritics, tatweel, signs or hamza on a letter, and a space between a number and its letters (65W is `65 w`). It fills `products.search_text`, a generated column, and is used on the typed text. Changing the function later needs a migration that calculates the column again, because PostgreSQL does not do it for old rows. The function uses only built-in functions, so a backup can be restored.
- Every typed word must match the name or the search words, in any order. Colors and values are not searched. A word of one or two letters matches only the start of a word. A typed word is read in every form it may have: as it is, without "ال" or "لل" at its start, and, from five letters, with "ة" in place of "ات" at its end ("سماعات" is also "سماعة"). These other forms are looked for only at the start of a saved word. The saved text keeps its letters, because "ألوان" and "الساعة" start the same way. Other plurals need search words.
- A word that is nearly the same counts as a match (`strict_word_similarity` 0.6). Only when nothing is found is a mistake forgiven, so it never adds other products to a good result: in a word of four letters or more, two swapped letters, one wrong letter (two from eight letters), or two words typed as one. Numbers are never forgiven. Two words typed as one are found only from the start of a saved word. An unfinished "ا", "ال" or "الس" is also understood only then.
- `findProducts(db, typed)` in `catalog` is the one search function. It returns no quantity and no wholesale price. `withStock` adds the quantity and, for the main role, the wholesale price.
- A box barcode or a label link gives the product with its `variant`, before any other match. The link is read by its end, because an Arabic keyboard changes its letters: `12?v=57` arrives as `12؟ر=57` or `12؟د=57`.
- The camera uses the same search. `findScanned` in the admin accepts only a result with `variant`, so an unknown code never adds a product whose name looks like it.
- A search loads 25 rows and then the next, as every list does. `?before=<id>` names the last product shown, and the database works out its place in the order again: likeness first, the id last. That product also says whether the first page matched exactly or forgave mistakes, so every page matches the same way. A product renamed between two pages may appear twice or not at all, and if it was the last one shown, others may too. A scanned product is an extra first row, and no page repeats it.
- Measured on a development Mac in a shop with repeated words, with 50 rows in a page: a page takes 8 to 20 ms with 1,000 products and 50 to 135 ms with 10,000, also for a wrong word and for page 2.
- The order form shows the products of the first page only, and says when there are more.
- The typed text is `?q=` in the address, and typing replaces the history step.

### What the customer is looking at

- `listing.ts` in `contracts` is the one description of a store list: `q` (the searched text), the filters (today only `category`) and `before` (the place in the list). `listingSchema` checks it, and an empty `q` counts as none. `listingAddress` in `listing-address.ts` writes it as an address, always in the same order and without empty values. It is in its own file, without zod, because the script of the cart loads it, and zod would add 25 kB to that page. No other code reads or writes these parameters of the store.
- The store page checks its address once with `listingSchema` and passes the result on. `GET /api/public/products` takes the same description, and replaces the separate public search route. The tiles, the "More products" link, "search the whole shop", the canonical address and the sitemap are all `listingAddress` with one value changed. The search form sends the filters as hidden fields, made from the description too. The way back needs nothing, because it belongs to a step of the history.
- `filters.ts` in `catalog` turns the filters into one SQL condition, which always starts with `isPublic`. The list and the search both add it, and so does the search for a barcode or a label link.
- In the search, the condition is in the query that chooses and orders the products, before the 25 are cut. So a page is full and has the same order as in the whole shop. The step before it, which asks if a word matches exactly or a mistake must be forgiven, looks at the whole shop without the filters, but without hidden products when a customer searches. Otherwise a hidden product with the exact word would leave the customer with no result instead of a similar product. If the shop has the word, but not in this category, the answer is "nothing found" and not products with a similar name.
- Measured with the code of the search and this condition, on a development Mac with 10,000 products and 311 categories, 25 rows in a page: 4 to 55 ms inside a category, where the same words take 12 to 126 ms in the whole shop. That holds for a category of 998 products, one of 7 and an empty one, for a word that is in a third of the shop, and for a wrong word. A category made no search slower.
- "Nothing found" does not say how many products the whole shop has, because counting them is a second search of the slow kind.
- A page may be kept by search engines only when its description holds nothing but `category` and `before`. A later filter is therefore not kept, without a change.
- A later filter means one field in `listing.ts` and in `listing-address.ts`, one condition in `filters.ts`, and its control on the page with its texts. A highest price, tried on paper, touches these places, the two language files and the tests: no route, link, sitemap or paging. Sorting by price is not a filter, because it also changes `before`.
- The admin keeps its own lists and search without filters. It shares `findProducts`.

### API and interface

- `/api/public/` is for everyone. `/api/main/` is for the main role alone, and others get 404. Everything else under `/api` is for any signed-in user. One check and one test cover all routes.
- A route reads the signed-in user, with id and role, from `c.var.user`. The admin reads it from `UserContext`.
- Every 401 opens the sign-in page from one place, `src/shared/api.ts`, so no screen handles it.
- The routes under `/api/main/users` answer 404 for the owner's id, to everyone. The list returns the owner apart from the users, from `OWNER_EMAIL`, even before the first sign-in.
- The signed-in user also carries `isOwner`. The owner alone can send the first setup.
- `adminLanguage` in `languages.ts` decides the language of the admin and its sign-in page: the person's own choice, then the shop's `admin_language`, then the browser's.
- `GET /api/public/shop` answers `shop: null` before the first setup, and the admin then shows the setup in place of every page. A product cannot be added before it, because `lockCurrency` finds no shop.
- Logic throws `AppError` with an error code, and `app.ts` turns it into a response. Each feature adds its own codes.
- A route names the schema of its input in `defineHandler({ query, param, json })`. Input that does not match answers 400 `invalid_input` by itself. Do not call `.parse()` on input: its error answers 500.
- Logic functions take a `Database`, which is the connection or a transaction. Whoever owns the operation opens the transaction.
- `createApp` receives everything the routes need from outside in one object: the database, the picture storage, the Google client, the site address and the owner's email.
- Any address under `/admin/` without a dot opens the admin page, so links open and refresh directly. An address with a dot is a file, and a missing one gives 404.
- A value inside a text is written `{n}` in the language file and passed by name: `translate('left', { n: 3 })`.
- Admin navigation and data loading use React Router. A tab and its pages are added in `sectionsFor(role)` in `src/admin/sections.ts`, so a page of the main role does not exist for sales. A section shows in both bars. With `bar: 'top'` it shows only in the laptop's bar, and is a row in "More" on a phone. With `bar: 'bottom'` it shows only on a phone.
- A loader that gets `not_found` or `invalid_input` shows "Page not found", so a wrong id in an address needs no check in the screen. The button on that page loads the admin again, which also brings the right tabs to a person whose role changed while the page was open.
- A request that fails throws `ApiError`, and `errorText` turns it into a text. Forms use React and the `contracts` schemas. A money field goes inside a `<form>` saved by a submit button, without `noValidate`, because only that check stops an unclear amount from being saved as empty. `useSaving` runs a save and holds its state and error. `usePauseAfter` keeps a button disabled for one second after it appears or after what it acts on changes, so a quick second press never confirms something the person has not read. The order form, the buttons of an order and `ConfirmDialog` use it. `ConfirmDialog` first closes and then starts the work, so an answer that comes at once can open a new question. After a change to the shop or the person's language, `useReload` loads both again. The store uses ordinary links.
- A picture is uploaded when it is chosen, and the form saves its path with the other fields.
- Long lists load 25 rows (`pageSize`), and the rest while scrolling. The newest id comes first, and `?before=<id>` gives the next rows, so nothing repeats while rows are added. `LongRows` in the admin does the loading, and `more-products.ts` in the store.
- `/api/products` is what both roles read. What belongs to the main role comes from `/api/main/products`, or is added by role in `getProduct`.
- The store shows customers the quantity left up to 20 only, not the real number (`cartLimits.pieces`). `/api/public/products` lists the products with `soldOut` and `next`, the id for the next page.
- `/products/12?v=57` opens on that variant when it is live, even if it is sold out. Otherwise the first variant in stock opens.
- Before the first setup the store answers 503, so search engines come back later. A health check uses `/api/public/shop`.
- The cart lives in two texts in `localStorage`: `cart` (`57x2,61x1`) and `cart-sent`, the last link opened in WhatsApp. The link reader checks both, so a broken value is an empty cart. `src/store/cart.ts` is the only file that touches them.
- "Buy" uses the code of `cart-sent` again when the products and quantities are the same, and makes a new one otherwise. Emptying the cart removes both texts.
- The cart page asks `GET /api/public/products/variants?ids=57,61` (30 at most) for today's names, prices and quantities. A deleted variant has `left: 0`, so the customer sees it as sold out. A hidden one is not in the answer, and the page then removes it from the cart. When fewer pieces are left, the page shows and sends the lower number, and the saved one does not change.
- WhatsApp publishes no length limit for `wa.me`. `message.ts` keeps the address under 8,000 characters by naming fewer products.
- `SITE_URL` in the environment is used for CSRF, the Google return address and links. A QR code is made in the admin from `location.origin`, which is the same address: Google sign-in returns only to `SITE_URL`, so nobody is signed in anywhere else.
- `QrCode` in the admin draws every QR code as SVG with `lean-qr`, which has no dependencies.
- `/admin/orders/1042/invoice` reads the same `getOrder` as the order page. Only this page refuses a cancelled order. The paper has its own `LocaleContext` with the language of the customer pages, inside a page in the language of the staff member.
- `Paper` writes the `@page` rule. A receipt is drawn on the screen at its printed width, 72 mm with margins of 4 mm, and its measured height becomes the height of the page.

### Labels and scanning

- `ScanButton` in `src/admin/scan/` is the one camera screen. A place gives it `find`, which turns the text of a code into what it needs, and `onFound`, which says whether to finish, what was added or why it was refused. It is a dialog and not a page, so a half-filled form behind it stays.
- `zxing-wasm` reads the codes in every browser, because Safari and Firefox have no `BarcodeDetector` of their own. It loads when the camera opens. By default it takes its file from another server, so `read-code.ts` gives it the address of ours. No picture leaves the device.
- A code counts again only after it was out of view for 1.5 seconds. The time of a request does not count. Coming back to a hidden tab starts again, so a code that is still in view counts once more. A code that finishes the work, such as opening a product, ends the reading.
- The camera stops when the dialog closes, the tab is hidden or an error happens. Browsers open it only on HTTPS and on localhost.
- A barcode field refuses the link of a label, in the form and in the API.
- `/products/:id/labels` is for the main role only. The size of the paper, the columns and the size of the code are in one object in `labels-page.tsx`. A variant prints 99 labels at most at a time.

### Tests

- One container per run, and a new database for each test file.
- One helper gives a signed-in user of any role: `signInAs` in `apps/api/test/test-app.ts`.
- No automatic browser tests. Interface logic (money, link, cart) is tested with Vitest, and screens are tried in the browser.

## Guards

Status: built (2026-12-28). The rules were tried with deliberate violations in a temporary copy.

One command on the machine: `pnpm check`. The result is pass or fail, with no AI and no outside service. Any error or warning stops it.

| # | Check | Tool | What it prevents |
| --- | --- | --- | --- |
| 1 | Format | Prettier | Different styles |
| 2 | Types | TypeScript strict | Type mistakes between the API and the interfaces |
| 3 | Code | ESLint with [typescript-eslint](https://typescript-eslint.io/getting-started/typed-linting) (typed) and [eslint-plugin-sonarjs](https://github.com/SonarSource/SonarJS/blob/master/packages/analysis/src/jsts/rules/README.md) | Common mistakes and too much complexity |
| 4 | Boundaries | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | Reaching inside another module, circular imports, and the interface reaching the database |
| 5 | Dead code | [knip](https://knip.dev) | Unused files, functions and dependencies |
| 6 | Copies | [jscpd](https://github.com/kucherenko/jscpd) | Copy and paste |
| 7 | Languages | Our small script | A missing text in any language file, or different values inside it |
| 8 | Routes | Our test | An admin route that works without sign-in |
| 9 | Secrets | [secretlint](https://github.com/secretlint/secretlint) | A key or password in the code |
| 10 | Tests | Vitest on a real PostgreSQL | Stock and order mistakes |

- All checks run together. The target is under a minute. The foundation alone takes about 6 seconds on the development machine.
- We use secretlint instead of gitleaks because it installs with `pnpm install`, so a contributor needs no extra program.
- Extra ESLint rules from our decisions: no `pgEnum`, no fractions for money, no permanent deletion except from `sessions` and `categories`, no `sql.raw`, no text inside screens, and no fixed left or right in CSS. They catch the usual forms, not every possible trick. The skill covers the rest.
- TypeScript stays on version 6 because typescript-eslint does not support 7 yet.
- [lefthook](https://github.com/evilmartians/lefthook) stops the operation on failure and installs itself with `pnpm install`:
  - Before every commit: format and ESLint on changed files only, and secrets. The target is a few seconds.
  - Before every push: the full `pnpm check`.
- `main` will be protected on GitHub once the project is uploaded: no direct push, and no merge before the check passes. This is the condition that `--no-verify` cannot bypass.
- GitHub runs the same command on a PR, because a contributor may skip the local check. Deployment does not repeat it.
- We do not use SonarQube Server: it needs 4 GB of memory to start ([requirements](https://docs.sonarsource.com/sonarqube-community-build/server-installation/server-host-requirements)). The plugin above is from the same company and covers many of its rules, not all.

The `pre-pr` skill runs `pnpm check` first and stops if it fails. It then reviews what a program cannot see: where logic lives, the right permission for each operation, lock order, simplicity and agreement with the PRD. Its opinion is remarks. The command decides.

## Public routes

A public route starts with `/api/public/`. Every other route under `/api` needs sign-in, even one that does not exist, and a test checks this.

## Deleting and editing

- Deletion is a soft delete wherever possible: a `deleted_at` column, queries leave deleted rows out by default, and the main role can restore.
- A unique rule on names and codes that can be reused covers only rows that are not deleted.
- Never deleted at all: orders (cancelled), stock entries and history (insert only), and users (banned).
- Permanent deletion is for expired sessions, because they have no value after they end, and for categories, because one holds only a name and its products stay.
- Selling at zero stock is forbidden. The main role adds a stock-in or a correction first.
- The products of a confirmed order can be edited while it is "new", and the quantity difference is recorded as entries. Once it is out for delivery, it is cancelled and a new one is created.

## Pictures

- Pictures live in S3-compatible storage, not on the server's disk. We use Cloudflare R2, and any compatible service works by changing settings only.
- We only upload, and read the logo for the browser tab's icon. No picture is deleted, because restoring needs the old ones. Any S3 operation other than `PutObject` and `GetObject` needs a check first, because R2 does not support all of S3: [S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/).
- The code that knows S3 is in one file. The database stores the path without the domain, so changing the service or domain does not touch the data.
- The id of a new product is reserved from the `product_ids` sequence when the first picture is chosen, so the folder is known before saving. Unused ids are fine.
- One folder per product, and one folder per picture with its versions:

  ```text
  products/12/k7x2m9/240.webp
  products/12/k7x2m9/600.webp
  products/12/k7x2m9/1200.webp
  shop/p4d8q1/600.webp          the logo
  categories/m2v7c4/240.webp    a category's picture
  ```

  The database stores `products/12/k7x2m9`, and the code adds the size.
- `GET /api/public/shop` returns `picturesUrl`, the public address of the storage, beside the shop. Every other response holds only the stored path. The interface keeps `picturesUrl` in one React context, and `<Picture>` in `apps/web/src/shared` builds the full address.
- Three WebP versions are made once at upload: 240 for thumbnails, colors and the cart, 600 for the product list, and 1200 for the product page. A picture smaller than a size is not enlarged.
- Compression is WebP at quality 80 (lossy), not lossless: the difference is usually not visible in product pictures and the size is much smaller. We compare it with the original on real pictures before the first release. Phone data inside the picture, such as location, is removed.
- We do not use Cloudflare Images for conversion: it works only with a domain on Cloudflare, and its free plan is 5,000 conversions a month, after which new sizes return an error: [Pricing](https://developers.cloudflare.com/images/pricing/).
- The browser picks the version with `srcset` and `sizes`, based on where the picture is and the screen density, with no code from us: [MDN: Responsive images](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images). Three sizes is the least that [web.dev](https://web.dev/articles/serve-responsive-images) recommends (3 to 5).
- The original file is not kept. Adding a size above 1200 later means uploading the pictures again.
- Accepted files are JPEG, PNG and WebP, up to 25 MB, 60 megapixels and 16,383 pixels on a side. The content decides, not the name.
- Uploads go through `api`: it checks the file, resizes it and then uploads it. Storage keys never reach the browser.
- The customer loads pictures directly from storage through the shop's domain, so they do not pass through the shop's machine. The `r2.dev` address is for trying things only: [Public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/).
- A picture's folder has a random name and its content is never replaced. A new picture is a new folder, so pictures stay in the browser cache for long and an old version never appears.
- The browser tab has one icon. With a logo it is `GET /api/public/shop/icon.png`: a square of 96 pixels on white, with the whole logo inside, made from its 240 version. It is a PNG because SVG is not in [the list of formats that Google supports](https://developers.google.com/search/docs/appearance/favicon-in-search) for the icon beside a result. Without a logo it is `icon.svg`, with the first letter of the name, because drawing a letter in a PNG needs a font on the server. A direct link to the logo does not work, because Chrome stretches a wide picture into a square. `api` reads the logo from the storage with its own key, because Cloudflare can answer a server with a check page at the public address. The `.png` and `.svg` endings let Cloudflare keep the icon for its one day. `<ShopIcon>` chooses the icon and puts the logo, or the color and name, in its address, because browsers keep an icon for days even if it changes.
- The picture of a deleted product stays, because restoring needs it.
- A category's picture is uploaded when it is chosen, as the logo is, and the form saves its path. The folder does not hold the category's id, because a new category has none yet. When the picture is changed or removed, or the category is deleted, the database forgets the path and the files stay unused, as with the logo. The three versions of a photo take well under 1 MB, so we do not add deleting from the storage for them.
- A category tile uses the 240 version, 3 to 12 kB for a photo, where 600 takes 10 to 43 kB. So its picture is at most 80 CSS pixels wide on a phone: 240 is then enough for a screen of density 3, and a wider one makes some browsers load 600. The tiles seen at opening load at once, and the others with `loading="lazy"`.

## The server

- We keep the code light and do not limit it: no service is held to an amount of memory or processor. An old machine with Ubuntu is enough, but it is not the target.
- Docker Compose with one command: `api`, `postgres` and an optional `cloudflared`.
- Building happens in CI. The machine downloads ready images and builds nothing.
- The image holds no build of the API: Node removes the types itself when it starts. So `erasableSyntaxOnly` refuses syntax that Node cannot remove, and `packages/contracts` stays outside `node_modules`, where Node does not do it.
- The image uses Node 26, supported until April 2029. `sharp` needs a processor with SSE4.2, and Node itself needs less. Node supports Alpine from Linux 6.12, so the guide asks for Ubuntu 26.04.
- The image is Alpine. After many heavy pictures the API kept about 140 MB, and 530 MB on Debian, whose memory allocator returns less.
- `src/headers.ts` puts the security headers on every answer. A page may load only from our own address, and pictures from `PICTURES_URL`. `unsafe-inline` is for styles alone: the shop's color and the `@page` rules. So a new outside address, or a script written inside a page, needs a change there.
- Requests are not limited by internet address: in Iraq many people usually share one, so an address is not a person. During an attack the owner turns on Cloudflare's own protection, as the guide says.
- Repeated Google callbacks have no protection of their own: with 3,000 waiting at once for a Google that did not answer, the product list still took a few milliseconds in most cases, and the memory came back.
- Only `api` shares a network with `postgres`. `api` itself listens on `127.0.0.1`, and visitors come through the tunnel, where Cloudflare gives HTTPS.
- All migrations of an update run in one transaction when `api` starts. If one fails, none stays, and the older version still opens.
- On `SIGTERM` the API takes no new request and finishes the open ones. Docker waits 30 seconds. A sale is one transaction, so stopping never leaves half of it.
- Pictures are processed once at upload, one after another. Only the small icon of the browser tab is drawn when it is asked for, in 1 to 10 ms. Four of the heaviest kind took about 800 MB one after another, and more than 2 GB together.
- `sharp` uses one thread for a picture, because more threads give almost nothing. In the image on 15 processors, the heaviest picture took 1.7 s and 476 MB with one thread, and 3.0 s and 582 MB with the 15 it chooses by itself. A phone photo took 98 ms and 116 ms.
- A normal 48 megapixel phone picture takes the whole `api` process to about 120 MB. The heaviest file we accept, a 60 megapixel interlaced 16-bit PNG, takes it to about 630 MB (measured on a development Mac). In the container, eight pictures sent together reached 720 MB.
- Tried on a development Mac in a nested Docker with 2 processors and 2.5 GB without swap, which leaves 0.5 GB of the 3 GB for Ubuntu. With 50,000 orders, the heaviest pictures, the report and store pages together for 35 seconds took `api` to 511 MB and `postgres` to 145 MB. The tunnel was not running.
- We measure memory and page speed on the real machine before the first release.
