# Features

Status: the plan is final (2026-12-28).

Everything the web version needs before its first real use, split into features. The details of what each one does are in [`PRD.md`](./PRD.md), its look is in [`Design/`](../Design/), its code rules are in [`Architecture.md`](./Architecture.md), and how it is built and merged is in [`Workflow.md`](./Workflow.md). This file says where to start and where each feature ends.

Before starting, every session reads: its feature here, `Workflow.md`, "Import direction" and "Fixed decisions" in `Architecture.md`, and "Decisions" in [`Design/README.md`](../Design/README.md).

## Conditions for every feature

They are not repeated in each feature:

- Screens match the design on phone, tablet and laptop, in Arabic and English.
- Loading, empty and error states are built, not only the successful one.
- All text is in the language files.
- Permission is checked in the API and tested with both roles. What sales may not use gives 404, and no response to sales holds a wholesale price or profit.
- Logic is tested on a real PostgreSQL.
- No field, screen or option beyond what was agreed.
- A button or tab that opens a later feature does not appear before it. The later feature adds it to every screen where it is drawn, listed there under "Adds to existing screens".
- Each feature adds its sample data to `pnpm seed`.

## Order

| # | Feature | Depends on | Can run with | Status |
| --- | --- | --- | --- | --- |
| 0 | Foundation | nothing | nothing | merged |
| 1 | Interface shell | 0 | 3 | merged |
| 2 | Sign-in and permissions | 1 | 3 | merged |
| 3 | Picture storage | 0 | 1, 2 | merged |
| 4 | First setup and settings | 2, 3 | nothing | merged |
| 5 | Users | 4 | 6, 7, 8, 18 | merged |
| 6 | Products | 4 | 5, 18 | merged |
| 7 | Stock and cost | 6 | 5, 18 | merged |
| 8 | Search | 7 | 5, 18 | merged |
| 9 | Store | 8 | 11 | merged |
| 10 | Cart and WhatsApp | 9 | 11 | merged |
| 11 | Creating orders | 8 | 9, 10 | merged |
| 12 | Opening a WhatsApp order | 10, 11 | nothing | merged |
| 13 | Following an order | 12 | nothing | merged |
| 14 | Delivery company settlement | 13 | 15 | merged |
| 15 | Invoice | 13 | 14 | merged |
| 16 | Labels and scanning | 9, 11, 15 | 17 | merged |
| 17 | Reports | 14 | 16 | merged |
| 18 | First run on the server | 9 | 10 to 17 | merged, still to run and measure on the real machine |
| 19 | Launch | 16, 17, 18 | nothing | merged, still to try on the real machine |
| 22 | SEO | 19 | nothing | merged |
| 23 | Share a product | 22 | 21 | merged |
| 21 | Categories | 22 | nothing | merged |
| 24 | Hidden products | 21 | nothing | merged |
| 25 | Services | 24 | nothing | merged |
| 26 | Expenses | 25 | nothing | merged |
| 20 | Backup and restore | 21 | nothing | |

Milestones that can be tried:

- **After 8:** the main role manages products and stock.
- **After 13:** selling is complete, from the customer's cart to delivery.
- **After 17:** the whole design is built.
- **After 19:** our shop really runs on it.
- **After 22, 23, 21 and 20:** the first public release.

Sign-in comes before products because every admin operation needs a user and a role, and the product history names who made each change.

## The worked example

One example, tested by features 7, 13 and 17:

1. Batch A: two pieces at 10,000. Batch B: five pieces at 12,000.
2. Sell 3 pieces for 45,000 after discount: cost 32,000, profit 13,000.
3. Correct the price of batch B to 11,000: cost 31,000, profit 14,000.
4. Edit the order down to two pieces: the piece returns to B, because B was the last batch taken from.
5. Cancel the order: A has two pieces again and B has five.

## The features

### 0. Foundation

**Goal:** solve once what every feature would run into, before two sessions start together.

**Includes:**

- Logic functions that run inside a transaction, foreign keys allowed between modules, and the import direction checked automatically.
- `AppError`, the `/api/main/` routes, and one place that receives configuration and storage.
- Admin links that open and refresh directly, such as `/admin/new?...`, in development and production.
- All design texts in the language files, with support for values inside a text, such as "{n} left".
- One container for the tests, `pnpm seed`, and a command that prepares a worktree with its own database and ports.
- Checks that ignore the worktrees folder, and a correct comparison with `main` in the `pre-pr` skill.

**Does not include:** anything a user sees.

**Done when:** its rules are tried with deliberate violations, and a second worktree runs beside the first without interfering.

### 1. Interface shell

**Goal:** one base for all screens, so that no feature invents its own button.

**Includes:**

- The design's colors, font and spacing in Tailwind, with the font served from our files.
- The shared pieces: button, field, money field, choice, list row, card, badge, notice, confirmation dialog.
- The admin frame: navigation at the bottom on a phone and at the top on a laptop, the page header, and moving between pages.
- The "Page not found" page, and the loading, empty and error states.
- The language list with search.
- Showing money and dates, and typing an amount in the shop's currency.
- API error codes translated in one place.
- A developer-only page that shows every piece and is not part of the production build.
- Translation that does not depend on the browser, so server rendering in 9 can use it.

**Does not include:** any screen with data.

**Screens:** `not-found`, `lang-open`, `lang-search`, `lang-none`. The loading and error states are pieces here, and their screens are in 11.

**Done when:** every piece works in both directions, with the keyboard and in the six shop colors, and the store bundle holds no admin code.

### 2. Sign-in and permissions

**Goal:** only people added by the main role enter the admin, and every API request has a known user and role.

**Includes:**

- Google sign-in, verifying the token, and tying the account to its permanent id at first sign-in.
- The complete users table and the sessions table, one-month sessions, and checking state and role on every request.
- A function that ends all of a person's sessions, used by 4 and 5, and clearing expired sessions.
- The owner from the environment variables, who can never be banned or lowered.
- The CSRF check and the cookie attributes.
- Signing out of this device.
- Returning after sign-in to the requested page, inside our site only. Someone who opened the admin directly reaches the first tab that exists.
- A test sign-in for development in a separate entry file that the production entry never imports.
- A test helper that gives a signed-in user of any role.

**Does not include:** adding and banning users (5), and password sign-in (deferred).

**Screens:** `login`, `login-none`.

**Done when:** an email that was not added and a banned user get the same answer with no session, a user banned while working lands on sign-in with "Account not found.", an expired session lands there with no message, and sales get 404 from the main role's routes.

### 3. Picture storage

**Goal:** upload a picture once, and have it reach the customer in the right size without passing through our server.

**Includes:**

- Uploading to S3-compatible storage, known by one file.
- Checking the file: its real type, size and dimensions.
- Three WebP versions (240, 600, 1200) at quality 80, without phone data and in the right orientation.
- Paths and folders as in `Architecture.md`.
- An upload route for the main role, and reserving the product id at the first picture.
- A picture piece in the interface that picks the right version.
- Local storage for development and tests, with no R2 account.

**Does not include:** the upload screens, which belong to products and settings.

**Done when:** a file that is not a picture is refused even if its name says it is, and a large phone picture is processed within a memory limit written in the test. It can be tried from the developer page.

### 4. First setup and settings

**Goal:** the owner prepares the shop from one screen and changes it later.

**Includes:**

- The first setup screen, for the owner alone: customer language, default staff language, name, currency, WhatsApp and logo.
- The store stays closed to customers before it is complete.
- Settings: the same fields, with the delivery fee, the shop color, and the cancellation period for paid orders with its hint. Feature 13 uses the period.
- The function that locks the currency, called by 6.
- Before setup is complete, every admin page sends the owner to it.
- The time zone from the owner's device during setup.
- Each staff member's own language, which comes before the default staff language, and signing out of all their devices.

**Screens:** `setup`, `settings`, `store-closed`.

**Done when:** nobody but the owner can open the first setup, it cannot be opened twice, and sales see only their personal settings.

### 5. Users

**Goal:** the main role adds and stops a staff member without touching the server.

**Includes:** the list, adding by email and role, changing the role, banning and lifting the ban, and signing a person out of all devices.

**Adds to existing screens:** the "Users" row in `settings`.

**Screens:** `users`, `user`, `user-add`, `user-ban`, `user-banned`.

**Done when:** a ban and a role change take effect at once on an open session, the owner's account cannot be touched, and lifting a ban does not bring old sessions back.

### 6. Products

**Goal:** define a product with its colors and second option, without quantities.

**Includes:**

- Adding and editing: pictures and colors, name, price, description, the second option and its values, search words, and a box barcode for each variant.
- Each color with each value is a separate variant with a fixed id used by the link, the label and the stock.
- Deleting and restoring a product, color or value.
- The admin product list and product page.
- The start of the product history: price changes.

**Does not include:** quantities and wholesale prices (7), smart search (8), and customer pages (9).

**Screens:** `stock`, `stock-empty`, `stock-deleted`, `item`, `item-simple`, `item-new`, `item-add`, `item-edit`, `item-delete`, `item-deleted`.

**Done when:** a simple product, one with colors only, one with values only and one with both all work. Editing options does not change the ids of existing variants, including when the first color or value is added to a simple product. The currency locks with the first product.

### 7. Stock and cost

**Goal:** a quantity that is always right, and a cost whose source is known.

**Includes:**

- Stock-in: quantities per variant, a wholesale price and a note. Each stock-in is a batch.
- Deducting from the oldest batch and returning to the same batch, as functions that orders use.
- Correcting a count by its difference. An increase is attached to the latest batch and refused if there is none. Correcting a wholesale price that was typed wrong.
- Stock left and the latest wholesale price in the list and on the product page.
- The complete product history.

**Does not include:** real sale entries, which come from orders (11).

**Adds to existing screens:** "Add stock" and "Correct the count" in `item`.

**Screens:** `stock-in`, `stock-in-one`, `stock-fix`, `stock-price`, `stock-price-one`, and the quantity parts of `stock` and `item`.

**Done when:**

- A quantity never becomes negative, even with two sales of the last piece at the same moment.
- The worked example passes, including the partial return.
- The quantity of a simple product stays after adding its first color or value, and the quantity of a deleted color comes back when it is restored.
- A stock-in that is months old can be reached in a long history and its price corrected.
- No code edits or deletes a quantity entry.

### 8. Search

**Goal:** find a product even when its name is written differently.

**Includes:**

- Treating Arabic spellings as one: أ/ا, ة/ه, ى/ي, diacritics and "ال". Part of a word, and a small typing mistake.
- Searching the name, search words and barcode, in one place used by customers, the admin and orders.
- A USB reader that types into the same search field: a box barcode or our own label link finds the exact variant.

**Screens:** search in `stock`, and `stock-none`. The rest comes with the store and orders.

**Done when:** a list of real Arabic examples written as a test passes, deleted products do not appear, and nothing internal reaches the customer.

### 9. Store

**Goal:** customers see the products quickly, and search engines can read them.

**Includes:**

- The products page with search, and the product page, both rendered on the server.
- Choosing a color and value, with sold-out ones faded. A label link opens the product on its variant.
- Title, description, canonical link, structured data, sitemap, and a preview when a link is shared.
- The language of the customer pages, and the shop's color and logo.

**Does not include:** the cart (10).

**Screens:** `products`, `products-search`, `products-none`, `products-empty`, `products-loading`, `products-error`, `product`, `product-simple`, `product-out`, `product-missing`.

**Done when:** the complete product is in the HTML before any JavaScript, and public responses never show a wholesale price or a quantity above 20.

### 10. Cart and WhatsApp

**Goal:** from the cart to a ready WhatsApp message, with no customer account.

**Includes:**

- The cart on the customer's device, with prices and availability refreshed when it opens.
- The delivery fee as a separate line.
- The message text in the language of the customer pages, and the link `/admin/new?c=…&i=…` without prices.
- Writing and reading the link in one piece of code in `contracts`, used by 12.

**Adds to existing screens:** "Add to cart" on the product page, and the cart icon.

**Screens:** `cart`, `cart-empty`, `cart-changed`, `cart-sent`, `whatsapp`.

**Done when:** nothing reaches the shop before the message is sent, the cart code changes if the cart changes after WhatsApp was opened, and every cart the interface allows makes a link that the reader accepts.

### 11. Creating orders

**Goal:** staff record a sale, direct or delivered, from one screen.

**Includes:**

- Adding products by search, quantities, and the goods price after discount.
- "Direct sale" first and selected, then "Delivery" with phone, address and fee.
- Confirming as one operation: saving the order with its prices, locking the variants in a fixed order, and adding the sale entries.
- A direct sale becomes "Paid" at once.
- The orders list by state, search by number or phone, and the order page for reading.
- The order history table with its first entry, and cost and profit for the main role only.
- The "Add product" button in `orders-empty` for the main role only.

**Does not include:** changing state, editing and cancelling (13), and the link (12).

**Screens:** `order-manual`, `order-direct`, `order-direct-done`, `order-delivery`, `order`, `orders`, `orders-empty`, `orders-clear`, `orders-search`, `orders-none`, `orders-loading`, `orders-error`, `orders-paid`.

**Done when:** pressing confirm twice does not make two orders, a sale above the stock left is refused completely with no trace, the price after discount is never negative or above the goods price, and changing a product's price does not touch an old order.

### 12. Opening a WhatsApp order

**Goal:** one press on the link fills in the order, and staff review and confirm it.

**Includes:**

- Reading and checking the whole link, and rejecting all of it if it is broken.
- Prices and availability from the database.
- Warnings for what is sold out or deleted, and for a link that was already confirmed, with a way to open its order.
- The order is always a delivery.

**Screens:** `order-link`, `order-link-phone`, `order-link-out`, `order-link-used`, `order-link-broken`.

**Done when:** opening the link saves nothing, the same link never makes two orders even if two staff members confirm together, and random values in the link never cause a server error.

### 13. Following an order

**Goal:** an order moves from "New" to "Delivered", and every step has a known person behind it.

**Includes:**

- State transitions in one place in the code.
- Editing products, amount and details while the order is "New", with quantity differences recorded as stock entries.
- Cancelling before and after delivery, for both roles. A paid order can be cancelled only within the period in the settings. After that the button disappears and the API refuses. The goods return to their batches.
- Every step written in the order history.

**Adds to existing screens:** the next state, "Edit" and "Cancel" in `order`, and cancelling in `order-direct-done`.

**Screens:** `order-edit`, `order-out`, `order-done`, `order-cancel`, `order-off`, `orders-out`, `orders-off`.

**Done when:** the API refuses every transition that is not allowed, cancelling twice does not return the goods twice, a paid order past its period cannot be cancelled, changing the period takes effect at once, and reducing an order from two batches and then cancelling it brings each batch back to its first count. Editing keeps the old price of an existing line and the same discount.

### 14. Delivery company settlement

**Goal:** know what the company owes, and mark what it paid.

**Includes:**

- In the "Delivered" filter: selecting orders, their total without the delivery fee, a "Paid" button, and "Undo".
- Paying a single order from its page, and returning it to "Delivered" at any time. For delivery orders only.
- All of it for the main role, and written in the order history.

**Screens:** `orders-done`, `orders-done-clear`, `orders-settled`, `order-paid`, `order-unpaid`.

**Done when:** sales see an ordinary list without the settlement tools, and the total matches what is really moved even if an order changes in the meantime.

### 15. Invoice

**Goal:** a page or file to give the customer.

**Includes:** the print page in the language of the customer pages, the discount and fee, a QR that opens the order for staff, sending as text through the device's share menu, and a shop setting for the paper: A4 or an 80 mm receipt.

**Adds to existing screens:** "Invoice" on the order page in its different states, and "Invoice paper" in `settings`.

**Screens:** `invoice`, `invoice-direct`.

**Done when:** it prints cleanly on real paper, and the QR shows nothing to someone without access.

### 16. Labels and scanning

**Goal:** reach a product with the camera instead of typing.

**Includes:**

- QR labels for each variant, in the number needed, without a price.
- Camera scanning in the product list, when adding to an order, in stock-in, and for filling the box barcode in the product form.
- Reading our label and the factory barcode, with a message for an unknown code and for a blocked camera.

**Adds to existing screens:** the scan icon in `stock`, `stock-in`, `item-add`, `item-edit` and the order screen, and "QR labels" in `item`.

**Screens:** `labels`, `scan`, `scan-item`, `scan-stock`, `scan-unknown`, `scan-blocked`.

**Done when:** a label that was really printed is read by an Android phone and an iPhone, and the scanning library loads only when the camera opens.

### 17. Reports

**Goal:** one page that answers: how much did we sell, how much did we earn, and what are we short of?

**Includes:**

- Today, this month and last month: sales, profit, number of orders, shrinkage and damage.
- Sales per staff member, for the same three periods.
- The amount owed by the delivery company, which opens the settlement.
- What is sold out or running low.

**Counting rule:** every confirmed order that is not cancelled counts on the date it was confirmed, for the person who created it. Shrinkage and damage are the downward corrections less the upward ones, each on the date of its entry, and are not taken from profit.

**Adds to existing screens:** the "Reports" tab in the navigation, for the main role.

**Screens:** `reports`.

**Done when:** the worked example passes with a cancellation in a later month, day limits follow the shop's time zone, and the page is 404 for sales.

### 18. First run on the server

**Goal:** the system runs on the real machine early, so its problems do not appear at the end.

**Includes:**

- Ready images built in CI, a Docker Compose file for production, and an optional tunnel.
- Automatic migrations on update, and a health check.
- The first version of the setup guide: domain, Google app, R2 and the owner's email.
- A first measurement of memory and picture upload on the server machine.

This run is for trying only. The shop does not open to customers before feature 19.

**Done when:** a clean machine reaches the first setup screen with one command after the settings file is written.

### 19. Launch

**Goal:** open our shop to customers with confidence.

**Includes:**

- Security headers, response compression and cache times.
- No limit on requests by internet address, because many people share one.
- The final measurement on the server machine: memory and page speed.
- The complete guide, including updating, with one command that copies the data by hand before an update. The guide says that the shop has no automatic backup yet, and how to turn on Cloudflare's protection during an attack.

**Done when:** a person who follows only the guide goes from an empty server to a first sale, and an update keeps the data.

### 22. SEO

It was added after the plan, so its number does not follow the order. It comes before 21, because both change the head of the store's pages.

**Goal:** search engines and shared links say what the shop and each product are. The pages are already complete, so this corrects what is wrong or missing.

**Includes:**

- A product without a description gets its own sentence, with the names of the product and the shop, for search engines and shared links. It has no price, because a link in an old chat keeps the old one.
- A product with the price 0 has no structured data, because it would say that the product is free.
- The first page tells search engines the shop's name, address and logo as structured data (`WebSite` and `OnlineStore`). A search and a next page do not.
- The icon of the browser tab is a square PNG when the shop has a logo, because SVG is not in the list of formats that Google supports there. Without a logo it stays the SVG with the first letter.
- The main picture of the product page loads before the others, and `robots.txt` also covers `/admin` without a slash at its end.
- An optional sentence in the settings that says what the shop sells and where, such as "Phone and laptop accessories in Baghdad". It joins the shop's name in the title of the first page, and comes first in its description. The longest is 60 characters, because Google cuts a title at the width of the screen, and the name needs room too. The first setup does not ask for it.
- A short part in the guide: Google Search Console, and what to do before it.

**Does not include:** names in addresses, structured data for each color or size, delivery, returns, brand, barcode or ratings, a date of change in the sitemap, pictures in the sitemap, and JPEG copies for shared links. A test in WhatsApp decides the last one.

**Done when:** each of these is in the HTML of a real page, no page became slower, nothing in the data is something that the shop did not say, and a shop without the sentence has the title and description of before.

### 23. Share a product

It was added after the plan, so its number does not follow the order. It comes before 21.

**Goal:** a customer sends a product to someone else with one press.

**Includes:**

- The share button of the product page, as in "Sharing a product" in `PRD.md`.
- Copying the link where the browser has no share menu.

**Does not include:** buttons for single apps, a counter, tracking, and sharing the cart or a search.

**Screens:** `product`, `product-simple`, `product-out`, `product-copied`.

**Done when:** the shared address opens the same color and size, closing the share menu shows no error, the page says that the link was copied only when it was, and nothing moves on the page when the button appears.

### 21. Categories

It was added after the plan, so its number does not follow the order. It comes before 20.

**Goal:** a customer reaches a kind of product without typing.

**Includes:**

- The categories screen for the main role: adding, renaming, ordering, moving and deleting, on 3 levels, with an optional picture for each category.
- The category field in the product form.
- The row of tiles in the store and the way back up, with its own address for each category, its title and its line in the sitemap. The next 25 products and going back to the same place work inside a category too.
- The page of a category for search engines, as in "Categories" in `Architecture.md`.
- The search inside a category, and one press to search the whole shop when nothing is found there. The list has one description, as in "What the customer is looking at" in `Architecture.md`, so that later filters fit in.

**Does not include:** any other filter, adding many products to a category at once, several categories for one product, a list of all levels in the store, a filter in the admin, and sales by category.

**Screens:** `cat*`, `cats*`, `item-cat-open`, `products-search`, `products-none` (approved).

**Adds to existing screens:** the way to the categories on the products page of the admin, the category field in the product form, and the row of tiles on the store's products page.

**Done when:** a category shows the products of every level below it, two people who change the tree at the same moment cannot make a loop or a fourth level, deleting a category unlinks no more products than the person agreed to, a search inside a category gives full pages in the order of the whole shop, and a shop without categories looks exactly as before, except that search results have a cross which clears the search.

### 24. Hidden products

It was added after the plan, so its number does not follow the order.

**Goal:** the shop sells a product without showing it to customers.

**Includes:**

- A switch in the product form, and a mark in the product list and on the product page of the admin.
- Every public answer leaves the product out: the list, the search, the scanned code, the product page, the cart, the tiles of the categories and the sitemap.

**Does not include:** hiding one color or size, hiding a whole category, hiding many products at once, and a link that shows a hidden product to chosen customers.

**Adds to existing screens:** the switch in `item-new` and `item-edit`, and the mark in `stock` and `item`. They are designed before they are built.

**Done when:** no public answer holds the name, price or picture path of a hidden product, a search by a customer gives the same results as if the product did not exist, staff sell it like any other product, and showing it again brings it back to its place in the store.

### 25. Services

It was added after the plan, so its number does not follow the order.

**Goal:** the shop records paid work, with a price that is decided at the sale.

**Includes:**

- Adding, renaming, deleting and restoring a service, for the main role.
- The price field on its line in the order screen, for a new order and for editing one.
- The service in the order, the invoice, the sales and the profit.

**Does not include:** a usual price, a cost, parts that leave the stock by themselves, following a repair from receiving to returning it, services in the store, and a separate line for services in the reports.

**Adds to existing screens:** adding a service on the products page, the service in `stock` and `item`, and the price field in `order-manual`, `order-direct`, `order-delivery` and `order-edit`. They are designed before they are built.

**Done when:** an order with only a service and one with a service and goods are both confirmed, edited and cancelled correctly, the stock changes only for the goods, the profit of an order is its price after discount less the cost of its goods, a typed price is never lost or replaced when the lines are read again, a service without a price stops the order, and stock-in is refused for a service.

### 26. Expenses

It was added after the plan, so its number does not follow the order.

**Goal:** the owner sees what is left of the profit after what the shop pays.

**Includes:**

- One screen for the main role: a short form, and the list of expenses under it, with cancelling.
- The lines for expenses and net in the report, and the same report for this year and last year.

**Does not include:** types of expenses, spreading one expense over months, expenses that repeat by themselves, a picture of the receipt, the money in the drawer, and expenses for the sales role.

**Screens:** `expenses`, `expenses-empty`, `expense-cancel`.

**Adds to existing screens:** the new lines, the years and the row that opens the expenses in `reports`.

**Done when:** an expense counts on the day it was paid in the time zone of the shop, also on the first day of a month and a year, a cancelled one leaves its own month and not the current one, pressing twice saves one, the sales role reaches none of it, and the report of a full year opens quickly.

### 20. Backup and restore

**Goal:** the shop's data survives a broken machine, and the owner saves it without commands.

**Includes:**

- Copies made by themselves, kept outside the machine, and old copies removed.
- Restoring in the guide, on an empty machine and on one with data. R2 pictures are not part of it, and the guide says so.
- A button for the main role that downloads a copy of the data. It is designed before it is built, because the current design does not have it.

**Done when:** a copy is really restored by following the guide, and the restored shop signs in, shows its orders and accepts a new one.

## Decided by the manager

Cancelling an order after settling with the company returns the goods and takes the order out of sales. The money is settled outside the system.

## Needed from the owner

None of these stops the building. Every feature works locally with sample data:

| Needed | Before |
| --- | --- |
| Google app (Client ID and Secret) | Trying the real sign-in in 2 |
| R2 account and a domain for pictures | Trying the real storage in 3 |
| GitHub repository, to build the images | 18 |
| Domain and the owner's email | 18 |
| The server machine and where it is hosted | 18 |
| A printer and two phones to try | 15, 16 |
| Shop name, logo, currency, WhatsApp number and delivery fee | 19 |

## After the web

In no final order:

- The mobile app, for staff and customers.
- A public link where a customer follows their order.
- Several delivery companies, with separate accounts.
- Adding many products to a category at once, from the page of the category.
- Sales by category in the reports.
- Labels on a roll printer and in other sizes. Today they print on A4.
- A privacy page, edited in the settings, with a link in a place that customers reach, because the list of products loads on while they scroll: what we keep about customers (phone, address) and staff (email, history), and why. Perhaps with return rules. No terms of use for now.
- A usual price for a service, which the staff can change at the sale.
- Password sign-in.
- Electronic payment.
