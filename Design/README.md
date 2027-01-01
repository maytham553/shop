# Shop design

The requirements are in [`PRD.md`](../Docs/PRD.md) and the code rules in [`Architecture.md`](../Docs/Architecture.md).

Every customer and admin screen as HTML that can be pressed and moved through. The three sizes and both languages come from the same file.

## How to use it

- Gallery: [`index.html`](./index.html). It opens without a server. The top bar switches the width (375, 768 and 1280), the language and the shop color.
- Customer tour: [`products.html`](./screens/products.html), then the watch, the cart, and WhatsApp. The link inside the message takes you to the staff side.
- Any screen alone: `screens/order.html?lang=en&accent=0b6b57&role=sales`. The language, color and role travel with the links.

Do not edit `screens/`, `index.html` or `assets/locales.js` by hand. They are generated.

| File | What it holds |
| --- | --- |
| `assets/build-screens.py` | The screens |
| `assets/kit.py` | Shared pieces: button, field, row, notice, page frame |
| `assets/shop.css` | The design system |
| `assets/locales/ar.json` and `en.json` | All interface text |
| `assets/gallery.py` | The gallery |
| `assets/build-images.py` | The product drawings |

After any change:

```sh
python3 Design/assets/build-screens.py
```

The script stops if a text is missing in one language, a text is no longer used, Arabic text is written outside the language files, or a link points to a screen that does not exist.

## Design system

- **One color that the shop changes**: `--color-accent`. Six ready colors instead of a free picker, so white text on them always stays readable.
- **Token names are Tailwind 4 names**, and the breakpoints are Tailwind's (`md` and `lg`). The start of `shop.css` is copied into `@theme` as it is.
- **The font is Readex Pro**, Arabic and Latin in one 29 KB file of our own (`assets/fonts/readex-pro.woff2`), in weights 400 to 600. Its licence is OFL, and the text in `assets/fonts/OFL-readex-pro.txt` stays with it. Until it arrives, text appears in the device's font.
- **Weights**: 600 for headings and amounts, 500 for buttons and names, 400 for the rest.
- **Customer pages are white**, with only the cart total on a quiet gray. Products in the cart are separated by space, not lines.
- **Admin pages are light gray** (`--color-ground`), and everything to be read sits on a white card: lists, tables, history and order amounts. Forms sit directly on the ground, with white fields.
- **Print is always white**: the invoice and labels print without a ground or corners.
- **Field borders are light** (`--color-edge`) and below a 3:1 ratio, so every field has a name above it, text inside it or a value. Text contrast is 4.5:1 or more with all six colors.
- **Everything pressable is 44px or more**, and the main action is 48.
- **Logical CSS** (start/end), so the screen flips with the language without a second file.
- **Digits are 0-9 in both languages**, because phone numbers, barcodes and "256GB" are written with them anyway.
- **No dark mode and no charts.** They were not asked for.

## Decisions

### Menus (approved by the owner on 2 January 2027)

- **Main role on a phone, five places:** Orders, Products, Expenses, Reports, More. Five is the most that fits with words at 320px.
- **"More"** holds what is opened less often: Categories, Users, Shop settings, "Open the shop", and then the staff member's own account (language and sign out).
- **Main role on a laptop, seven places, and no "More":** Orders, Products, Categories, Expenses, Reports, Users, Settings. The bar has room, so a menu would only hide three of them and add a press. On a tablet (768px) the seven stand closer together. A shop name that is too long is cut before they are.
- **"Open the shop"** opens the customer's pages in a new tab. On a laptop it stands alone at the far end of the bar, because it leaves the admin. Below 1280px it is only the icon, with its name for a screen reader. Sales do not have it.
- "Deleted" is a link under the search on Products, on the phone and on the laptop. "Categories" is not there.
- The account is under "More" on a phone, and at the end of Settings on a laptop.
- **Sales keep three places:** Orders, Products, My account. It is the settings page with their account only, so the tab and the title say "My account".
- A page that is opened from "More" has a back arrow on a phone and no tabs, like every inner page. On a laptop Categories, Users and Settings stand in the bar, so they have no arrow. The bar marks the place of every inner page: a category marks Categories, a user marks Users, and "Deleted" marks Products.

### Customer

- The list of products loads on while the customer scrolls, so nothing important stands below it.
- The cart shows the quantity, and the product page does not ask for it.
- The minus becomes a bin at 1, so there is no separate delete button.
- The delivery fee is a separate line above the total in the cart and the message. If it is zero in the settings, the line does not appear.
- The product description sits under the add button and appears only if it was written.
- The share button is a quiet icon at the end of the price line, away from the add button. Without a share menu it copies the link and says so for a moment (`product-copied`). If copying fails, nothing appears.
- What is sold out in the cart fades and is not counted, and buying continues with the rest.
- The cart does not empty itself after WhatsApp opens, because we do not know whether the message was sent. The customer empties it with a button.
- The cart code `c` changes if the cart changes after WhatsApp was opened. Otherwise the second order would be taken as a repeat.

### Orders

- One screen for the link, manual entry, direct sale and editing.
- Searching for a product shows each variant in its own row, so adding takes one press.
- "Goods price after discount" is filled with the goods price and can be edited, and the system shows the discount. If the products change afterwards, the discount stays the same and the price changes.
- Total = goods price after discount + delivery fee. The default fee comes from the settings, and staff can change it in the order.
- The orders list shows what the customer pays. Profit and reports leave the delivery fee out.
- A manual order starts on "Direct sale", which comes first, then "Delivery". A direct sale hides the customer details and the fee, so no wrong total is read to the customer.
- The phone number is required to confirm a delivery order, not a direct sale.
- A quantity never goes above the stock left, in the cart or in the order.
- An order from a link is always a delivery, so the choice does not appear. The same goes for a broken link, whose products are added by hand.
- A cancelled order has no profit and no invoice.
- The invoice shows the time of the order after its date, which the screens do not draw.
- The screens show the invoice on A4, and one of them on 80 mm paper (`invoice-service-80`). The 80 mm receipt has the same content in one narrow column, in black, with the QR under the name of the shop.
- The whole address and notes field is printed on the invoice, and a hint under it says so.
- The state is the filter in the list. The list opens on "New".
- Only the button for the next state is colored.
- **Settling with the delivery company is the "Delivered" filter itself**, not a separate screen, because the two lists are the same: every order that was delivered and whose money has not arrived. Its amounts leave out the delivery fee, unlike the other lists, and a line above the button says so.
  - Agreed. It adds to the ordinary list: a checkbox for each order, the total of the selected ones, one button, "Undo" after pressing, and a line in the reports. It adds no screen and no menu section.
  - For the main role only, in the list and inside the order. Sales see an ordinary list with what the customer paid, without selection, total or button.
  - The main role returns a paid order to "Delivered" from its page at any time. Paying and returning are written in the order history.
- A direct sale becomes "Paid" at once, for both roles.
- Yellow is for what waits for something (out for delivery, delivered), and green for what is finished (paid).

### Products

- "Pictures and colors" is one list: a picture without a color for a simple product, or a picture for each color.
- Search words and the box barcode sit under "Optional fields".
- There is no quantity field when adding. After saving, "Add stock" becomes the main button.
- "Correct the count" asks for the number that is really there, and the system records the difference.
- A wrong wholesale price is corrected from the product history, under the stock-in entry itself, by the main role only. The old price and who corrected it stay in the history.
- The product page shows the latest wholesale price, not an average, because cost is taken from the oldest batch (FIFO) and an average would mean nothing.
- The label has no price, so it is not printed again when the price changes.
- A USB reader types into the search field, so it needs no screen.

### Hidden products

- One checkbox in the product form, above "Optional fields" and always in sight, so nobody misses it.
- The sign is the word "Hidden": beside the count in the product list, and beside the name on the product page (`item-hidden`). Nothing else changes for the staff.
- The customer gets no new screen. An old link opens `product-missing`, and the cart leaves the product out without a message.
- After a product is added, the text says "It can be sold once stock is added" for every product, because the old text promised it to customers.

### Services

- The two add buttons stand together beside the title: "+ Product" is the main one and "+ Service" the quieter one. The words are short so both fit on a phone, and a screen reader hears "Add product" and "Add service". "Deleted" keeps a row of its own under the search. The form has the name only, and saving returns to the list, because a service needs no stock.
- "Deleted products" became "Deleted", because services are there too.
- A service has the same drawing as a category without a picture. In the list it says "Service", with no price and no count.
- The name is edited on the service's own page, so there is no edit screen. It has no history. For sales, the row in the list is not a link, because the page would be empty.
- A deleted service is restored from "Deleted", so it has no page of its own. A price of 0 is allowed, for work that is done for free.
- In an order, the price of one is typed on the line of the service. Until every service has its price, the order shows no sum at all: no goods, no discount and no total. A part of the total would be read as the total.
- The confirm button is not disabled when a price is missing. It returns to the empty field and marks it, like the phone number of a delivery.
- A service that is already in the order is disabled in the search. Its quantity changes only on its line, because a second repair can have another price.
- The order page and both invoices do not change. A service is a line like the others.

### Categories

At most 3 levels. The rules are in `Docs/PRD.md`, "Categories".

**Store.** One row of picture tiles above the products. There is no list of all levels, because a small or medium shop has few categories.

- The row does the whole job, so there is no second line for the chosen category:
  - "All" is always first. It shows all products again.
  - The open category has a dark border.
  - A category with others inside it shows them after a thin line (`cat-1`, `cat-2`). What stands before the line is the way back up, with an arrow between its levels. What stands after it can be chosen now.
  - A category with nothing inside keeps the row it was in, and only the border moves (`cat-one`, `cat-3`).
- The row scrolls sideways on a phone, and its edges fade to show that. It stays at its start, and moves only when the open category and the edge of the next one do not fit. It wraps on a laptop so that all are seen. It is drawn for about 10 categories, and more still work.
- Every choice is a link. JavaScript only scrolls the row to the open category.
- The shop uploads the picture of a category, on any level. It is optional. Without one, the tile shows a simple grey drawing of a picture, the same for every category, in the store and in the admin. A product always has a picture, so it never needs this drawing.
- The picture is 72 px wide and cut to a square from the middle. A thin border keeps white pictures visible, and a picture without a background gets the grey of the tile. A name takes two lines at most. `cat-mixed` shows all of these in one row.
- A category with no products in it or below it is not shown. A shop without categories shows `products` as it is today.
- An old link to a category that was deleted or became empty shows "Page not found" with a button to all products (`cat-gone`).
- The search and the category work together:
  - Inside a category, the field says "Search this category", and the results come from it and what is below it (`cat-search`).
  - The row stays on the results, and choosing a category keeps the text (`products-search`).
  - Each choice is shown and cleared where it was made: the text in its field with a cross, the category in its row with "All". Clearing one keeps the other. A later filter would follow the same rule, in a row of its own with "All" first, so nothing here has to move.
  - Nothing found inside a category (`cat-search-none`): one line, and one button that searches the whole shop for the same text.
  - A shop without categories has the same search without the row.

**Admin.** Main role only. Opened from "More" on a phone and from the bar on a laptop (see Menus).

- Pressing a row in `cats` opens what is inside it, and the pencil edits. The number counts the products of the category and everything below it.
- Renaming, moving and ordering are one form (`cat-edit`): the name, the category it is inside, and the category it comes after. There is no dragging, because it is hard on a phone. A category is added inside another by choosing "Inside" in the same form, so it needs no button of its own.
- A new category goes to the end of its level. The "Inside" list shows only places that are possible: not the category itself, no place inside it, and no place that would make a fourth level. After a move the category goes to the end of its new level, so "Order" disappears as soon as "Inside" changes.
- The picture field is the one the logo has: it uploads when chosen, and "Save" waits for it (`cat-pic-up`). An error stands in place of the hint (`cat-pic-bad`). A picture that is too large has its own text in the same place. The picture never blocks saving. The small picture also shows in the list.
- When someone else changed the categories at the same moment, one line above the form says that nothing was saved (`cat-refused`).
- The same name may be used in two places, but not twice in the same place.
- Deleting, decided by the owner. Products are never deleted:
  - No products linked (`cat-delete`): the usual question.
  - Products linked (`cat-delete-linked`): the question says how many, and the button says what it does, "Unlink products (12) and delete". Going back leaves everything as it was, to move the products first.
  - Categories inside it (`cat-delete-no`): refused, with a short text that says to move or delete them first.
  - The number changed after the question was shown (`cat-delete-changed`): nothing is deleted, and the question comes again with the new number.

**Product form.** The same list with search as the language. Each category has its place written under it, and search finds it by its name or by the name above it. In a shop without categories the field does not show.

### Expenses

- Expenses are a main page with a place of their own in the tabs and the bar (see Menus). Somebody who wants to write down an expense has no reason to open Reports. The form stands first, so adding needs one press. Reports keep the line "Expenses" in the sums.
- One screen holds the form and the list. Adding is a description, an amount and "Save", because the day is already today. The form is then empty for the next.
- The list is in the order of entering, the newest entry first, also when its day is older.
- The grey example in the description says what belongs here, so no sentence explains it.
- There is no editing. The X on a row asks first, and the question shows the description, the amount and the day, because two rows can have the same description and amount. A cancelled one stays in its place, crossed out, with who cancelled it and when.

### Reports

- The summary has three periods, as in the system. The lines follow the calculation: sales, orders, sales profit, losses, expenses, net. "Orders" moved up, so nothing stands between the profit and the net.
- The two years are a second table with the same lines, because five columns do not fit a phone.
- The net has a line above it and is bold in every period. Below zero it has a minus sign and the same color as the others: a day with a salary is normal, not an error.

### Permissions

- Sales have three places, and the main role has all of them. See Menus.
- Sales see a product for reading only: no wholesale price and no buttons.
- Both roles use the same screen. What belongs to the main role is marked `data-main` and removed for sales. In the real system the server never sends it.
- "Sign out of all devices" is in every staff member's account, which also covers the owner losing a phone.

### Sign-in

- The sign-in page is the same wherever the staff member came from, and does not mention the order. After signing in they return to what they opened.
- An email that was not added and a banned user get the same result: the sign-in page with the line "Account not found.", without the email or a reason. Someone banned while working lands there too.
- What a staff member has no permission for is hidden. Opening its link directly shows "Page not found", the same page as any wrong admin link.

### Language

- Choosing a language is a list with search, the same one in the first setup, the customer page language, the default staff language and the staff member's own language.
- Each language appears under its own name. Search finds it by that name, or by its Arabic or English name (from the browser itself, so there is no list to translate).
- The screens do not draw the default staff language, which is under the customer page language in the first setup and the settings. They call the staff member's own language "Admin language", and the system calls it "My language".
- Keyboard: arrows to move, Enter to choose, Escape to close. On a phone the keyboard does not appear before the search field is touched, so it does not cover the list.
- The font file is Arabic and Latin only, so the names of other languages in the list use the device's font.

### Deleting

- A product, color or value: soft delete with restore.
- An order is cancelled and a user is banned. Neither is deleted.

## What the PRD left open, and the choice made

| Question | Choice here |
| --- | --- |
| What counts as a sale in the reports? | Every confirmed order that is not cancelled, on the date it was confirmed |
| Searching orders | One field: the number or the phone |
| Shop color | In the settings only, not in the first setup |
| Where does the logo appear? | Instead of the name in the store and invoice, and in the browser tab. The sample shop has no logo |
| Can sales cancel a paid order? | Yes, within the period in the settings (3 days by default), and it is written in the order history. After that the button disappears |
| Do shrinkage and damage reduce profit? | No, they are a separate line beside it |
| Time zone | From the owner's device during setup, without a field |
| The owner's account | Appears in Users without editing, and comes from the environment variables |
| The backup button | Not drawn. Feature 20 designs it, and its place is the settings |

## What is real and what is a sample

- Names, numbers, addresses and the shop name are samples. The domain `shop.example` does not exist.
- The product pictures were drawn for this design by a script, with no outside source.
- The QR codes are real and readable, but point to `shop.example`.
- The Google logo on the sign-in button belongs to Google and is used under its sign-in button guidelines.
- Quantities, the total, the discount, the delivery fee, choosing a color, the number of labels and printing all work. The camera, WhatsApp, the invoice's "Send" button, sharing a product and choosing pictures are drawings only.
- Languages after Arabic and English in the list are samples to show scrolling, and have no translation. Choosing a language changes only the field. The display language is switched from the gallery.
- The "not found" page opens from the gallery. The prototype does not stop a main-role page from being opened with `role=sales`. The server does that.
- Nothing is saved. Every row in a list opens the example drawn for it: orders open #1042, users open "علي", and products open the watch or the charger.
- The categories are samples. Those with others inside open "Audio", and the rest open "Watches". The pencils open one of three examples. The numbers do not match the 12 sample products.
- Search in the prototype knows only "سماعة" and "0770". Any other word opens "No results".
- The invoice here follows the gallery's language. In the system it uses the language of the customer pages.
