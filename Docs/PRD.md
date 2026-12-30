# Requirements

Last updated: 2026-12-28

## The first rule

Simplicity comes before everything. A screen, field or option without a clear benefit does not go in.

- One shop. Delivery goes through one delivery company.
- Always online. No offline mode.
- Every sale is recorded in the system.

## Goal

A simple, light, open-source project that any small business owner can rely on. Each shop runs its own copy, and our shop is the first user. It is light by itself, so an old machine with Ubuntu is enough.

It is not made for one kind of goods. The examples and designs use electronics.

## Agreed

### Customer

- Three screens: products, product, cart.
- No account and no sign-in.
- The cart lives in `localStorage` on the customer's device. Nothing reaches the shop before the WhatsApp message.
- "Buy" opens WhatsApp on the shop's number with a ready message holding the products, the total and the link. The customer sends it.
- A very long message names the first products only, then says how many others there are. The total and the link are always whole, and the staff see every product through the link.
- No banners, pop-ups or ratings.

### The link in the message

Example: `/admin/new?c=k7x2m9q4t8wz&i=57x2,61x1`

- `c` is a random cart code. `i` holds variant ids and quantities. There are no prices in the link.
- Opening it only fills in the order. Nothing is saved and no stock is taken before "Confirm" is pressed.
- Prices come from the database.
- Opening a link that was already confirmed warns the staff member and does not repeat the order.
- Invalid values: the whole link is rejected with "The link is broken. Enter the order by hand."
- A valid link with a product that is sold out or deleted opens with a warning on that product.
- All database statements are parameterized, with a maximum quantity and a maximum number of products.
- WhatsApp cannot hide a link behind text, so it appears in full at the end of the message.

### Sharing a product

- One quiet button on the product page, in the store. It opens the phone's own share menu, so WhatsApp and every other app is there. There are no buttons for single apps, no counter and no tracking.
- It shares the product's name and its address with the open color and size, and nothing about the customer or the cart. It has no price, because a link in an old chat keeps the old one.
- Where the browser has no share menu, it copies the link and says so for a moment. If copying fails, nothing appears.
- A sold-out product can be shared. Without JavaScript the button does not appear.

### Colors and sizes

- A color is a picture and a size is a button. There is no third option.
- A product without colors or sizes does not show these options.
- One price per product. If a size or type has a different price, it becomes a separate product.
- Every color and size has its own count. Zero appears faded to the customer.
- A saved color or size can be renamed. It keeps its count and its barcode.

### Product description

An optional text field. It appears on the product page and is used for search engines.

### Stock is a ledger

- A quantity is not a number that gets edited. It is the sum of entries.
- A stock-in is added directly from the product page: quantities per color and size, the wholesale price and an optional note. There is no separate receipts screen.
- Confirming an order adds sale entries. Cancelling adds return entries.
- An entry is never edited or deleted. A mistake is fixed with a correction entry.
- A wrong wholesale price is corrected from the product page, which also corrects the profit of what was sold from that batch. The old price and who corrected it stay in the product history.
- "Running low" means three pieces or fewer.

### Categories

- A product has one category or none. A shop without categories looks as if the feature does not exist.
- Categories can hold categories, up to 3 levels, such as Electronics › Chargers › Wireless. Two levels are too few for a shop with mixed goods. A fourth adds one more press for the customer and holds only a few products in a small shop.
- A product can be in a category of any level. Opening a category shows its products and those of every category below it, the newest first.
- The main role adds, renames, orders, moves and deletes categories. A category moves with everything below it, and goes to the end of its new place.
- A category that holds other categories cannot be deleted. They are moved or deleted first, so one press never removes a whole branch.
- Before a category with products is deleted, the question says how many they are, and its button says what happens, such as "Unlink products (12) and delete". The products stay, without a category. If their number changed after the question was shown, nothing is deleted and the question comes again with the new number.
- Deleted products do not count in this number, because nobody sees them. They lose the category too, so a restored one comes back without a category.
- A deleted category cannot be restored.
- The product form has an optional category field.
- In the store, the categories are one row of picture tiles above the products, with the name under each. The row shows only the categories of the open place, and links lead back up. There is no list of all levels, because a small or medium shop has few categories. One category is open at a time. Each has its own address, which search engines can read. A category does not show when it and everything below it are empty. A sold-out product counts.
- The search works together with the category. A search inside a category finds only its products and those below it. Choosing a category while searching keeps the searched text, and choosing "All" searches the whole shop. A cross in the search box clears the text and stays in the category. It is there in a shop without categories too.
- When nothing is found inside a category, the page offers to search the whole shop for the same text with one press. So a customer does not think that the shop does not have it.
- Search engines keep the first page of the shop, each category, and their next pages. They do not keep a search, with or without a category.
- A category of any level can have a picture that the shop uploads. It is optional: without one, the store and the admin show one simple drawing, the same for every category.
- A name is written once, like the name of a product. The same name can be used in two places, but not twice in the same place.

### Search

- Search ignores spelling differences (أ/ا, ة/ه, ى/ي, diacritics, the prefix "ال") and accepts part of a word and a small typing mistake.

### Hidden products

- A product can be hidden from customers with one switch in its form, and shown again in the same way. It is for goods that are sold only inside the shop, such as a phone screen.
- Customers do not find it anywhere: not in the list, the search, a category or the sitemap. Its own link shows the same page as a deleted product. A category that holds only hidden products does not show either.
- If it was already in a customer's cart, it leaves the cart the next time the cart opens.
- For the staff it is an ordinary product: stock, wholesale price, labels, running low and reports do not change. Staff add it to an order by search or by scanning. A small mark in the product list and on its page says that it is hidden.
- An order link that a customer sent before the product was hidden still opens with it, and the staff decide.
- A picture or a preview that was already shared in a chat stays there. The system cannot remove it.

### Services

- A service is work that is sold, such as photocopying or a repair fee. The main role adds it with a name only.
- It has no stock, wholesale price, colors, sizes, category, label or picture. The staff see a simple drawing in its place. Customers never see it in the store.
- The staff member finds it by its name in the order screen and types the price of one. The quantity starts at 1. The order cannot be confirmed before the price is typed, and shows no total until then. A price of 0 is accepted, for work that is done for free.
- The price is saved in the order, like the price of a product. It can be corrected while the order is "New". A direct sale is never "New", so a wrong one is cancelled and entered again.
- A service appears once in an order, with one price and a quantity. Adding it a second time is not possible, because the second work may have another price. For two different repairs, the total is typed, or two services are used. For many copies, the staff can also leave the quantity at 1 and type the whole amount as the price.
- A service and goods can be in one order and one invoice. Nothing forces separate ones.
- A service has no cost, so its whole price is profit. It counts in sales, and is never "running low". Paper and parts that are used for it are not counted. A part, such as a screen, is sold as a product beside the service, or the profit is too high by its cost.
- A service has no history. The main role renames or deletes it on its own page, and the sales role sees it only in the lists.
- A product does not become a service, or the other way round. A wrong one is deleted and added again.

### Orders

- The price and name of each product are saved in the order, so old orders do not change when the product is edited.
- A discount is typed by hand: the staff member types the price after discount. It covers the goods and the services.
- The delivery fee is a separate line in the cart, order and invoice, and the customer pays it with the goods. It is zero in a direct sale.
- The delivery fee is a fixed amount in the settings. Staff can change it in the order.
- The delivery company takes its fee before handing the shop its money, so the fee is never part of sales or profit.
- Amount owed by the delivery company = goods price after discount for every "Delivered" order that is not paid yet, without the fee.
- Settlement happens in the "Delivered" filter of the orders list, with no separate screen. All these orders are selected with their total, the ones the company did not pay are unselected, and one press moves the rest to "Paid".
- One delivery company for now. Several companies with separate accounts are a later feature.
- The phone number is required for a delivery order, not for a direct sale.
- Cancelling after delivery is allowed and counts as a return.
- Any staff member can cancel an order. Who cancelled and when are written in the order history.
- A paid order can be cancelled for a limited period, counted from the last time it became "Paid". After that, cancelling is blocked. An unpaid order can be cancelled at any time.
- The period is a number of days in the settings, changed by the main role. The default is 3 days (72 hours). Zero blocks cancelling paid orders. A change applies to all orders at once. A hint under the field says that older reports may change.
- A cancelled order leaves the report of the day it was confirmed.
- States: new, out for delivery, delivered, paid, cancelled. More can be added later.
- "Paid" means the money reached the shop. A direct sale is paid at once. A delivery order is paid after settling with the company.
- Only the main role moves a delivery order to "Paid", and can return it to "Delivered" at any time. Both are written in the order history.
- Customer details: phone, and one field for address and notes.
- A manual order starts on "Direct sale", which is the first choice, followed by "Delivery". An order from a WhatsApp link is always a delivery.
- A direct sale uses the same screen, with a "Delivered now" button and no customer details.
- An order can be entered by hand without a link.
- No electronic payment.

### Users

| | Sales | Main |
| --- | --- | --- |
| Orders and confirming them | Yes | Yes |
| Seeing products and quantities | Yes | Yes |
| Editing products and prices | No | Yes |
| Reports and expenses | No | Yes |
| Settling with the delivery company | No | Yes |
| Users | No | Yes |

- Sign-in to `/admin` is a Google button. We keep no passwords. Cloudflare Zero Trust is no longer needed.
- The main role adds a staff member's email and role on the users page. An email that was not added cannot enter.
- An email that was not added and a banned user both return to the sign-in page with the same message: "Account not found." No session is created and no reason is given.
- The sign-in page says nothing about the order or page that was requested.
- What a user has no permission for is hidden, and opening its link directly gives 404.
- The email is only for adding someone in advance. The first sign-in stores the permanent Google id, and from then on that id identifies the person.
- A session lasts one month and is stored in our database.
- The main role can sign anyone out of all their devices.
- Opening an order link without a session asks for sign-in and then returns to that order.
- Each shop registers its own Google app once. The steps are in the setup guide.
- A ban stops the person at once, because their state is checked on every request.
- The main role can promote others. The owner's account is in the environment settings, and nobody can ban it or lower its role.
- The domain is on Cloudflare. Cloudflare Tunnel is optional, for publishing a machine inside the shop or home.

### First setup

- One screen on first run: customer language, default staff language, shop name, currency, WhatsApp number and logo (optional).
- Only the owner can open it. The owner's email is in the environment variables. Customers do not see the store before setup is complete.
- The currency locks after the first product, service or expense is added. Everything else can be changed in the settings, along with the shop color (six ready colors), the delivery fee, the cancellation period for paid orders and the paper of the invoice.
- An optional sentence in the settings says what the shop sells and where. It appears in the title and description of the store's first page: in the browser tab, in search results and in a shared link. It does not appear inside the page.
- The browser tab shows the logo, whole and not stretched. Without a logo it shows the first letter of the shop's name on the shop color, and before the setup a plain blue square.
- The time zone is taken from the owner's device during setup.
- Environment variables hold only what running needs: the database, Google keys, the owner's email, the site address and picture storage.

### Languages

- Arabic and English at first. Only the interface is translated, not product names or content.
- The first setup chooses two languages: one for the customer pages and a default one for the staff. The main role changes them in the settings.
- The whole admin is available in Arabic and English.
- Each language is one JSON file. Adding a language means adding one translated file.
- Choosing a language uses a list with search inside the interface, because there may be more than a hundred. Each language appears under its own name.

### Design

Simple and modern at the same time. Every screen is phone first, for customers and staff, then the web. The mobile app comes after the web is complete, for both staff and customers.

### QR

Supported for stock-in, invoices and more.

### History

- Kept per order and per product, and shown inside each one's page. It is not a general audit log.
- Order: who created it, who changed its state or amount, and when.
- Product: stock entries and price changes, who made them, and when.

### Reports

One page: today, this month and last month, this year and last year, sales per staff member, and what is running low. More can be added later.

### Building rules

- Every enum is stored as text and defined only in code, with no enum type or constraint in the database. Adding a value needs no database change. A value in use is never renamed.

### Technology

- A separate backend from the start, because the mobile app is coming. The backend is Hono, and the interfaces are React and Tailwind.
- The database is PostgreSQL.
- Product pictures and the logo live in S3-compatible storage such as Cloudflare R2, not on the server.
- All code is TypeScript (strict).
- The code is tidy and isolated, and a skill checks the structure before every PR. See [`Architecture.md`](./Architecture.md).
- Every backend operation checks the user and role itself and never relies on a hidden button.

### Deferred

Several delivery companies, password sign-in and electronic payment.

A public link where a customer follows their order without signing in. The link holds a long random code instead of the order number, so nobody can guess someone else's order, and it shows neither the phone nor the address.

## Details presented and not objected to

### Cost and profit

Two cases that never mix:

- **The supplier changed the price:** a new stock-in with a new price. Earlier batches and profits do not change.
- **The price was typed wrong:** the price of the original stock-in is corrected, which corrects the profit of everything sold from it, even in earlier months.

Rules:

- Every stock-in is a batch with a wholesale price. A sale takes from the oldest batch that has pieces left (FIFO).
- A sale entry points to its batch. The price is not copied.
- A sale from two batches makes two entries. A return goes back to the same batch.
- Order profit = goods price after discount − the cost of its pieces. The delivery fee is not included.
- Shrinkage and damage is a separate line in the report, at cost: downward corrections less upward ones. So a typing mistake that was corrected disappears when the pieces return to batches of the same price. With different prices a small difference stays. The line can go below zero.
- An upward correction is attached to the latest batch. If there is no batch, a stock-in is required.
- This is profit on goods and services. What a service uses, rent and salaries are expenses, which come after it in the report.
- A price correction keeps the old price, the new price, who and when.

Sources (read on 2026-12-28):

- FIFO and weighted average are both accepted for interchangeable goods: [IAS 2](https://www.ifrs.org/issued-standards/list-of-standards/ias-2-inventories/).
- A material error in an earlier period is corrected retrospectively: [IAS 8](https://www.ifrs.org/issued-standards/list-of-standards/ias-8-accounting-policies-changes-in-accounting-estimates-and-errors/). This is a standard for formal financial statements, and we take the principle from it.
- Square deducts by FIFO and corrects cost from the original stock-in: [Set and update unit costs](https://squareup.com/help/us/en/article/8262).
- ERPNext supports both methods and compares them: [FIFO and Moving Average](https://docs.frappe.io/erpnext/fifo-and-moving-average).

Only the main role sees the wholesale price and profit.

### Expenses

- An expense is money the shop pays that is not for goods: rent, a salary, paper, ink. It has an amount, what it was for, and the day it was paid. The day starts as today. It can be earlier, and never later.
- It counts whole on that day, also for a large purchase that lasts for months. So one month can look worse and the next ones better, and the year is close to right.
- The report shows sales profit, losses, expenses, and what is left: **net = sales profit − losses − expenses**. It can go below zero. It shows today, this month and last month, and also this year and last year.
- A wrong expense is cancelled and entered again, never edited. It leaves the sum of its own day, and stays in the list with who cancelled it and when.
- Only the main role sees, adds and cancels expenses.
- Not an expense: goods that are entered as stock, the fee that the customer pays to the delivery company, and money the owner takes for himself. A part bought for one repair is either stock or an expense, never both.
- The net is not the money in the drawer. Goods that are not sold yet are not in it, and neither is what the delivery company still owes.

### Search

- Search runs inside PostgreSQL with the `pg_trgm` extension, in one place that could later be replaced by an outside service.
- An optional product field holds extra search words, such as plurals and common names.

### Technology

React with Vite, Drizzle for the database, and Docker Compose to run it. The rules are in [`Architecture.md`](./Architecture.md).

### QR details

- Every variant has a printable QR label. It holds the product link: a customer opens the page with it, and staff add it to an order or a stock-in.
- Scanning works with the phone camera or with a USB reader that acts as a keyboard.
- An optional barcode field holds the code printed on the factory box, so that product needs no label.
- The invoice is a simple page to print or send, with a QR that opens the order for staff. It shows no customer details to anyone without access.
- The invoice has two papers: A4 and an 80 mm receipt. The main role chooses one for the whole shop in the settings. It starts as A4, and the first setup does not ask.
- "Send" shares the invoice as text, without the phone, the address or a link. Where the browser has no share menu, only "Print" appears. For a file, the person prints and chooses "Save as PDF".

### Options for any kind of goods

- The first option is the color and has a picture. The owner names the second option: size, capacity, length.
- The price stays one per product, so a 256 GB phone is a separate product from the 128 GB one if their prices differ.

### Language details

- Each staff member can choose their own language for the admin. Without a choice they get the shop's default staff language. Before the first setup it is the browser's language.
- The sign-in page uses the default staff language, because the person is not known yet.
- The WhatsApp message and the invoice use the language of the customer pages.
- The language file sets the language's name and direction. A missing text appears in English.

### Because it is open source

- One command runs it, and migrations run automatically on update.
- Our shop opens without an automatic backup. The setup guide has one command that copies the data by hand before an update. Backup and restore, with a download button, come before the first public release.
- Store pages appear in search engines, with a sitemap and a preview when a link is shared.

### Missing information

Shop name and logo, currency, WhatsApp number and hosting.
