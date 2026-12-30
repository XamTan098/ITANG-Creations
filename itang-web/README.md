# ITANG Peanut Creations: shop and admin

A web system for ITANG Peanut Creations, a small business in Doongan, Butuan City that makes peanut butter and tablea cocoa. Customers order on the shop site, and the business handles the orders on a separate admin site.

Made for IT101 and IS108 (Human-Computer Interaction).

## Objectives

- Let customers see the products and prices, and order without texting back and forth.
- Give the business one place for its orders, payments, stock and sales.
- Tell the business right away when an order comes in.

## Features

**Shop:** products with sizes and prices, bundle discounts that apply by themselves, free delivery in Butuan City, delivery to other places with the courier fee in the total, pick-up, GCash, Maya or cash, and a receipt. Orders can also be sent by text.

**Admin (with a password):** new orders and their status, payments, an overview of deliveries in the city and by courier with their expected days, tracking numbers and delays, courier fees, notes, stock, prices, sales, customers, pick-up days, orders that came by text, and an alert for each new order.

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
5. Send the customer the ready-made text message in the order, so they know that it is confirmed and when to expect it.
6. If a delivery takes longer, press **Delay by one day** or type the new day, then send the new message.
7. For an order outside Butuan City, press **Mark as shipped**, type the tracking number, and send the message.

## Delivery

| Where | Courier | Fee | When |
|---|---|---|---|
| Butuan City | The business | Free | Today or tomorrow, while stock lasts. The team texts the customer if it takes longer. |
| Outside Butuan City | J&T Express | By area and weight, added to the total that the customer pays | By text after the order is confirmed: 3 to 7 days to Luzon and the Visayas, 1 to 5 days in Mindanao, 5 to 6 days to island provinces, after the parcel leaves |

Customers choose a day only for pick-up.

J&T Express is the main courier because it is cheaper than LBC Express for a box of jars. These are the fees for a parcel from Mindanao to Luzon, checked on December 30, 2026:

| Packed box | J&T Express | LBC Express |
|---|---|---|
| Up to 0.5 kg | ₱105 | ₱215 |
| Up to 1 kg | ₱195 | ₱215 |
| Up to 3 kg | ₱215 | ₱335 |
| Up to 5 kg | ₱370 | ₱555 |
| Up to 10 kg | ₱715 | ₱1,120 |

LBC has a soft pouch for ₱155 up to 1 kg, but a pouch does not protect jars. LBC charges a valuation fee on top.

The LBC fees are for Metro Manila to Mindanao, used here for the other direction. Sources: [J&T fees](https://www.howtoquick.net/2019/07/jt-express-rates-luzon-visayas-mindanao.html), [LBC fees](https://sellershipment.com/ph-en/ecommerce-shipping-cost/lbc-express-shipping-rates-philippines/) and [J&T delivery days](https://philnews.ph/2023/09/04/jt-express-delivery-time-shipping-days-package-origin-destination/). Confirm them at the branch, then type the right fees, or choose the other courier, under **Settings** on the admin site. The first fees, the provinces of each area and the weight of the packing are in `shared/delivery.js`.

## Where the orders are

| File | What is in it |
|---|---|
| `saved/orders.txt` | Every order. The shop adds to it, and the admin site changes it. |
| `saved/settings.txt` | Prices, stock, courier fees, pick-up days and notice from the admin site. `{}` means the first values, from `shared/products.js` and `shared/delivery.js`. |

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

In `items`, 0 is Small, 1 is Medium and 2 is Large. The prices are worked out from the items. A delivery needs no `day`. One outside Butuan City also needs `"outside": true`, a `"province"` and a `"fee"`.

To start again without any orders, put only `[]` in `saved/orders.txt`.

**Keep the repository private.** The orders and the admin password are part of the code, so everyone who can see the code can see them. Don't push the orders of real customers.

## More settings

The QR codes for GCash and Maya are `gcash-qr.png` and `maya-qr.png` in `shared/images`. To change one, replace the picture. The names of the pictures and the first account names are at `PAYMENTS` in `shared/products.js`. The account names can also be changed under Settings on the admin site.

## Files

| Folder | What is in it |
|---|---|
| `shop` | The site for customers: `pages` is what they see, `api` answers its requests |
| `admin` | The site for the business, made the same way |
| `shared` | Products, prices, bundle rules, couriers and delivery days (`delivery.js`), design and pictures that both use |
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
