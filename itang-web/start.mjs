// Runs both sites on this computer: npm start
// The database is a folder (data), so there is nothing else to install.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { ADMIN_PASSWORD } from "./server/config.js";
import { serve } from "./serve.mjs";
import "./build.mjs";

process.chdir(import.meta.dirname);
const SHOP = Number(process.env.SHOP_PORT) || 3001, ADMIN = SHOP + 1;
process.env.SHOP_URL = `http://localhost:${SHOP}`;

let server;
try {
  if (!process.env.DATABASE_URL) {
    const db = await PGlite.create("data");
    server = new PGLiteSocketServer({ db, port: SHOP + 2, maxConnections: 20 });
    await server.start();
    process.env.DATABASE_URL = `postgres://postgres@127.0.0.1:${SHOP + 2}/postgres?sslmode=disable`;
    for (const stop of ["SIGINT", "SIGTERM"]) process.once(stop, async () => {
      await server.stop().catch(() => {});
      await db.close().catch(() => {});
      process.exit();
    });
  }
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

  The orders are saved in the folder data
  Press Ctrl+C to stop.
`);
