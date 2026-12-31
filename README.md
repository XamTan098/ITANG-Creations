# ITANG Peanut Creations: Online Shop and Order System

ITANG Peanut Creations is a small business in Doongan, Butuan City that makes peanut butter and tablea. It has only one Messenger account for both orders and private messages, so some orders get buried or forgotten. We made this system so that every order goes to one place.

The system has two connected websites:

- **Shop:** customers see the products and place their orders.
- **Admin:** the business receives and manages the orders.

This is our final project for IT101 and IS108 (Human-Computer Interaction).

## Live sites

| Site | Link | For |
|---|---|---|
| Shop | https://itang-creations-shop.vercel.app/ | Customers. No account is needed. |
| Admin | https://itang-creations-admin.vercel.app/ | The business. A password is needed. |

More about how the sites are hosted is under [Deployment](#deployment).

## Objectives

- Keep all orders in one place, so none are lost or forgotten.
- Let customers see the prices, fees and total before they order.
- Reduce mistakes in orders, payments and deliveries.
- Alert the business when a new order comes in.

## Features

**Shop**

- Products in three sizes, with prices
- Merienda bundles, with the discount added automatically
- Cart, checkout and order confirmation pages
- Free delivery in Butuan City, one delivery fee for the rest of the Philippines, or pick-up
- Payment by GCash or Maya with a QR code, and cash for pick-ups
- A box for the payment reference number

**Admin**

- An alert and a bell for new orders
- Order status, payment status and tracking number
- Ready-made text messages for the customer
- Overview of deliveries, pick-ups and jars to prepare
- Product prices and stock
- Sales and customer records
- Settings for the delivery fee, pick-up days and shop notice
- A form for orders that came by text

## Technologies and tools

| Tool | Use |
|---|---|
| HTML, CSS and JavaScript | Pages of both sites |
| Node.js | Server |
| PostgreSQL (Neon) | Online database |
| PGlite | Database when the system runs on a computer |
| Vercel | Hosting |
| GitHub | Source code |
| Visual Studio Code | Code editor |

## Installation and setup

1. Install [Node.js](https://nodejs.org) version 22 or newer.
2. Download or clone this repository and open the folder in Visual Studio Code.
3. Open a terminal and install the packages (first time only):

   ```
   npm install
   ```

4. Start both sites:

   ```
   npm start
   ```

5. Open the sites in a browser:

   - Shop: http://localhost:3001
   - Admin: http://localhost:3002

The terminal shows the admin password. There is no username. Press Ctrl + C to stop both sites.

Orders made this way are saved in the `data` folder on the computer. They are separate from the orders on the live sites.

## How to use the system

**As a customer**

1. Open the shop and press **Order now**.
2. Add jars or a bundle to the cart, then press **Checkout**.
3. Enter your details, choose delivery or pick-up, and choose how to pay.
4. Press **Complete order**.
5. For GCash or Maya, scan the QR code, pay the exact amount, then enter the reference number.

**As the business**

1. Open the admin site and sign in. Keep it open to hear the bell for new orders.
2. Open the new order and press **Confirm order**.
3. Check the payment, then press **Mark as paid**.
4. Press **Copy the message** and send it to the customer.
5. Press **Start preparing**, then **Mark as ready**. For orders outside Butuan City the button is **Mark as shipped**, and the tracking number can be added.
6. If a city delivery will take longer, press **Delay by one day** and send the new message.

## Delivery

| Place | Fee | Expected arrival |
|---|---|---|
| Butuan City | Free | Today or tomorrow, while stock lasts |
| Outside Butuan City, by J&T Express | ₱130 | 1 to 7 days after shipping, depending on the place |

The business can change the fee in **Settings** on the admin site.

## Deployment

Both sites are hosted on Vercel. They are two separate Vercel projects that use this one repository:

| Vercel project | Root Directory | Live link |
|---|---|---|
| Shop | `shop` | https://itang-creations-shop.vercel.app/ |
| Admin | `admin` | https://itang-creations-admin.vercel.app/ |

**Why there are two links.** Customers only need the shop. Keeping the admin site separate means that they do not see the tools of the business.

**How the sites are connected.** Both projects use the same Neon database. When a customer places an order on the shop, it is saved there, and the admin site shows it within about 20 seconds.

**Admin access.** The admin site shows only a sign-in page until the password is entered. The password is not written here. Please ask our group for it.

**Updates.** When new code is pushed to GitHub, Vercel updates both sites by itself.

To deploy a new copy of the system:

1. Push the code to GitHub, including `package-lock.json`.
2. Import the repository into Vercel twice. Set the Root Directory to `shop` for the first project and `admin` for the second.
3. Create one Neon database in Vercel and connect it to both projects. Leave the custom prefix empty, so both projects get a variable named `DATABASE_URL`.
4. Redeploy both projects. The tables are created on the first visit.

To check the database connection, open https://itang-creations-shop.vercel.app/api/orders. If it shows `nodatabase`, the shop is not connected. Customers can then only send their orders by text.

## Project structure

| Folder | Contents |
|---|---|
| `shop` | Pages and server functions of the shop |
| `admin` | Pages and server functions of the admin site |
| `shared` | Products, prices, delivery rules, styles and images used by both sites |
| `server` | Database, order checks and sign-in |

## Group members

| Name | Contribution |
|---|---|
| Xam Andrei S Tan | Video: introduction, features, design, HCI principles and cart |
| Ken Pelimer | Video: checkout, placing the order and payment |
| Klee John Quimado | Video: handling the order, admin site and conclusion |

## Credits

The food photos are from Flickr under the [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) license. The sources of all pictures are on the [Photo credits](https://itang-creations-shop.vercel.app/credits.html) page of the shop.
