// Runs both sites on this computer: npm start
// The orders are kept in the folder saved, so there is nothing to install.
import { ADMIN_PASSWORD } from "./server/config.js";
import { serve } from "./serve.mjs";
import "./build.mjs";

const SHOP = Number(process.env.SHOP_PORT) || 3001, ADMIN = SHOP + 1;
process.env.SHOP_URL = `http://localhost:${SHOP}`;

try {
  await serve("shop", SHOP);
  await serve("admin", ADMIN);
} catch (error) {
  console.error(error.code === "EADDRINUSE" ? `Port ${error.port} is in use. Is this already running in another terminal?` : error);
  process.exit(1);
}

console.log(`
  Shop   http://localhost:${SHOP}
  Admin  http://localhost:${ADMIN}
         Password: ${process.env.ADMIN_PASSWORD || ADMIN_PASSWORD}

  The orders are saved in saved/orders.txt
  Press Ctrl+C to stop.
`);
