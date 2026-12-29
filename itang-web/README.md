# ITANG Peanut Creations: shop and admin

A web system for ITANG Peanut Creations, a small business in Doongan, Butuan City that makes peanut butter and tablea cocoa. Customers order on the shop site, and the business handles the orders on a separate admin site.

Made for IT101 and IS108 (Human-Computer Interaction).

## Objectives

- Let customers see the products and prices, and order without texting back and forth.
- Give the business one place for its orders, payments, stock and sales.
- Tell the business right away when an order comes in.

## Features

**Shop:** products with sizes and prices, bundle discounts that apply by themselves, delivery or pick-up, GCash, Maya or cash, and a receipt. Orders can also be sent by text.

**Admin (with a password):** new orders and their status, payments, delivery fees, notes, stock, prices, sales, customers, open days, orders that came by text, and an alert for each new order.

## Technologies and tools

- HTML, CSS and JavaScript, without a framework
- Node.js for the server
- Text files for the orders and settings. There is no database yet.

## Install and run

1. Install [Node.js](https://nodejs.org) 22 or newer.
2. Open this folder in VS Code, then open a terminal with **Terminal > New Terminal**.
3. Run `npm start`. Nothing else has to be installed.

| Site | Address |
|---|---|
| Shop | http://localhost:3001 |
| Admin | http://localhost:3002 |

The admin password is `ADMIN_PASSWORD` in `server/config.js`. The terminal shows it too. There is no user name.

## How to use it

1. Open the admin site, sign in, and keep it open. It rings when an order comes in.
2. Open the shop in another tab, choose a size, and press **Order**.
3. Fill in the steps, press **Finalize order**, then **Place order**.
4. Back on the admin site, open the new order and confirm it.
5. Send the customer the ready-made text message in the order, so they know that it is confirmed.

## Where the orders are

| File | What is in it |
|---|---|
| `saved/orders.txt` | Every order. The shop adds to it, and the admin site changes it. |
| `saved/settings.txt` | Prices, stock, days and notice from the admin site. `{}` means the first values, from `shared/products.js`. |

You can also change these files by hand. The admin site shows the change within 20 seconds, without a new start. An order needs at least this:

```json
[
  {
    "details": {
      "number": "IT-1230-1001",
      "name": "Name of the customer",
      "mobile": "09170000000",
      "way": "Pick-up",
      "day": "2027-01-05",
      "address": "",
      "pay": "Cash",
      "items": [["peanut-butter-0", 2], ["tablea-discs-2", 1]]
    }
  }
]
```

In `items`, 0 is Small, 1 is Medium and 2 is Large. The prices are worked out from the items.

To start again without any orders, put only `[]` in `saved/orders.txt`.

**Keep the repository private.** The orders and the admin password are part of the code, so everyone who can see the code can see them. Don't push the orders of real customers.

## More settings

To show QR codes for GCash and Maya, put the pictures in `shared/images` and write their names at `qr` in `shared/products.js`. The account names are under Settings on the admin site.

## Files

| Folder | What is in it |
|---|---|
| `shop` | The site for customers: `pages` is what they see, `api` answers its requests |
| `admin` | The site for the business, made the same way |
| `shared` | Products, prices, bundle rules, design and pictures that both use |
| `server` | Reads and saves the text files (`storage.js`), checks orders, and keeps the password (`config.js`) |
| `saved` | The orders and settings |

`npm start` first runs `build.mjs`, which puts the pages and the shared files together in `shop/public` and `admin/public`. Don't change files there, because the next start replaces them.

## Put it online with Vercel

The two sites are two Vercel projects that use this one repository: one with the Root Directory `shop`, one with `admin`. They need no environment variables. Write the address of the shop at `SHOP_URL` in `server/config.js`.

Vercel can't save files while a site runs, so without a database:

- The online shop shows everything, but customers text their order. The page writes the text for them.
- The online admin site shows the orders that were pushed with the code, but can't change them.

Paste a texted order into **Add a texted order** on the admin site of your computer. Then commit and push `saved/orders.txt`, and the online admin site shows it.

## Use a database later

Only `server/storage.js` reads and saves the data. `load()` gives `{ orders, settings }`, and `change()` runs some work on them and saves the result. Replace the inside of these two and add `await` where they are used in `shop/api`, `admin/api` and `server/everything.js`. When the database works on Vercel, set `readOnly` to `false`. Also limit how many orders one visitor can send in an hour, and delete the password from `server/config.js`: set `ADMIN_PASSWORD` in the Vercel project instead.

## Group members

| Name | Contribution |
|---|---|
| | |
| | |
| | |
| | |
| | |

## Credits

The food photos are from Flickr under the [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) license. The names are on the Photo credits page of the shop.
