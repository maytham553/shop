# Mahalli (محلي)

A simple, open-source system for running one small shop: a product page for customers, and a small admin for the staff. In Arabic and English.

![The store on a laptop in English, and on a phone in Arabic: a row of categories with pictures, then products with names and prices](./Docs/images/store.webp)

## What it does

- **Store:** customers search, choose a color and a size, and fill a cart. They need no account.
- **Categories:** a row of pictures above the products, on up to three levels.
- **Sharing:** a button on each product opens the phone's share menu, or copies the link.
- **Orders through WhatsApp:** the cart opens WhatsApp with a ready message. The link in it fills in the order for the staff, who check it and confirm.
- **Sales in the shop:** the same screen records a direct sale.
- **Stock:** counted for each color and size, with the wholesale price of each batch that arrived.
- **Delivery:** follow each order, and see what the delivery company still owes the shop.
- **Paper:** invoices in A4 or as an 80 mm receipt, and QR labels for the products.
- **Reports:** sales, profit, expenses and what is left, for the day, the month and the year, with the sales of each staff member and what is running low.
- **Two roles:** sales staff do not see wholesale prices, profit or reports.

## What it does not do

- No electronic payment. The delivery company or the shop takes the money.
- No automatic backup yet. The setup guide has a command that copies the data by hand.
- One shop and one delivery company.
- It does not work without internet.

## How an order moves

<table>
  <tr>
    <td width="33%"><img src="./Docs/images/phone-product.webp" alt="Product page on a phone, in Arabic: a smart watch with its price, a share button, three colors and the button Add to cart"></td>
    <td width="33%"><img src="./Docs/images/phone-cart.webp" alt="Cart on a phone, in Arabic: three products, the delivery fee, the total and the button Buy on WhatsApp"></td>
    <td width="33%"><img src="./Docs/images/phone-order.webp" alt="New order in the admin on a phone, in Arabic: the same three products, the customer's phone and the button Confirm order"></td>
  </tr>
  <tr>
    <td align="center">1. The customer chooses a product and adds it to the cart</td>
    <td align="center">2. The cart opens WhatsApp, and the customer sends the message</td>
    <td align="center">3. The link in it fills in the order, and the staff confirm</td>
  </tr>
</table>

## The admin

<table>
  <tr>
    <td width="50%"><img src="./Docs/images/admin-orders.webp" alt="Orders list: new orders with their number, address, total and time, and a filter for each state"></td>
    <td width="50%"><img src="./Docs/images/admin-products.webp" alt="Products list: picture, name, wholesale price, price and the pieces left, with a mark on what is running low, two buttons to add a product or a service, and links to the categories and what is deleted"></td>
  </tr>
  <tr>
    <td align="center">Orders</td>
    <td align="center">Products and stock</td>
  </tr>
  <tr>
    <td><img src="./Docs/images/admin-settlement.webp" alt="Delivered orders, all selected, with the total that the delivery company owes and the button Paid"></td>
    <td><img src="./Docs/images/admin-reports.webp" alt="Reports: sales, orders, sales profit, losses, expenses and net for today, this month and last month"></td>
  </tr>
  <tr>
    <td align="center">Settling with the delivery company</td>
    <td align="center">Reports</td>
  </tr>
  <tr>
    <td><img src="./Docs/images/admin-invoice.webp" alt="Invoice of an order with its QR code, the product, the delivery fee and the total"></td>
    <td><img src="./Docs/images/admin-labels.webp" alt="QR labels for each color and size of a product, under the button Print"></td>
  </tr>
  <tr>
    <td align="center">Invoice</td>
    <td align="center">QR labels</td>
  </tr>
</table>

## Arabic and English

<table>
  <tr>
    <td width="50%"><img src="./Docs/images/admin-order-arabic.webp" alt="The page of an order in Arabic, from right to left: products, customer and amounts"></td>
    <td width="50%"><img src="./Docs/images/admin-order.webp" alt="The same order in English, from left to right"></td>
  </tr>
  <tr>
    <td align="center">An order in Arabic</td>
    <td align="center">The same order in English</td>
  </tr>
</table>

## Try it on your computer

You need [Node.js](https://nodejs.org) 26 or later, [pnpm](https://pnpm.io/installation), and [Docker](https://docs.docker.com/get-started/get-docker/) running.

```sh
git clone https://github.com/maytham553/shop.git
cd shop
pnpm install
pnpm worktree:prepare
pnpm seed
pnpm dev
```

The last command prints two addresses. The one that starts with `Local` is the store. The one after `Test sign-in` opens the admin: choose `main@example.com`. The sample shop is in Arabic, and the language changes in the settings. You need no Google or Cloudflare account for this.

[`Docs/Development.md`](./Docs/Development.md) explains the rest, and how to remove it all.

## Install it for a real shop

You need a machine with Ubuntu that stays on, a domain, and accounts at Google and Cloudflare. An old machine with 3 GB of memory is enough. [`Docs/Setup.md`](./Docs/Setup.md) goes from an empty machine to the first sale.

The published versions are early ones for trying, and the code here can be ahead of them. No shop has served real customers with the system yet, and copying the data is by hand.

## Technology

TypeScript everywhere. [Hono](https://hono.dev) for the API, [React](https://react.dev) and [Tailwind](https://tailwindcss.com) for the interface, and [PostgreSQL 18](https://www.postgresql.org) for the data. The store arrives as complete pages from the server, so search engines can read it. Pictures live in S3-compatible storage, such as Cloudflare R2, and staff sign in with Google. It all runs with Docker on one machine, with an image for amd64 and arm64.

## Documents

- [`Docs/Setup.md`](./Docs/Setup.md): how to install a shop and update it.
- [`Docs/Development.md`](./Docs/Development.md): how to run and change the code.
- [`Docs/PRD.md`](./Docs/PRD.md): what the system does.
- [`Docs/Architecture.md`](./Docs/Architecture.md): the code rules and their sources.
- [`Docs/Features.md`](./Docs/Features.md): the features, their order and what is ready.
- [`Docs/Workflow.md`](./Docs/Workflow.md): how a feature is built, reviewed and merged.
- [`Design/`](./Design/): the designs.

## Licence

The code is under the [MIT licence](./LICENSE). The font, Readex Pro, has its own licence, [OFL](./apps/web/public/fonts/OFL-readex-pro.txt).
