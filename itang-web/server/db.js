// The one database that the shop site and the admin site share
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { problem } from "./http.js";

let pool, tables;

const connect = async () => {
  if (!process.env.DATABASE_URL) throw problem(503, "nodatabase", "The database is not connected: DATABASE_URL is missing");
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
    pool.on("error", error => console.error("database", error.message));
    attachDatabasePool(pool);
  }
  // Made on the first request, so there is no separate step to set up the database
  tables ||= make().catch(error => { tables = null; throw error; });
  await tables;
  return pool;
};

const make = () => within(pool, async db => {
  await db.query("select pg_advisory_xact_lock(4210)");
  await db.query(`
    create table if not exists settings (
      id int primary key check (id = 1),
      data jsonb not null
    );
    insert into settings values (1, '{}') on conflict do nothing;
    create table if not exists orders (
      key text primary key,
      customer text,                              -- who placed it on the shop site, empty if the team added it
      details jsonb not null,                     -- name, mobile, address, jars, prices at that time, payment
      status text not null default 'new' check (status in ('new','confirmed','preparing','ready','done','cancelled')),
      paid boolean not null default false,
      fee int not null default 0 check (fee >= 0),
      took boolean not null default false,        -- its jars are taken off the stock
      times jsonb not null default '{}',          -- when it reached each status
      note text not null default '',
      delivery jsonb not null default '{}',       -- expected days, first promised day, tracking number, last text sent
      sender text,
      created timestamptz not null default now()
    );
    -- For a database from before version 4.1
    alter table orders add column if not exists delivery jsonb not null default '{}';
    create index if not exists orders_sender on orders (sender, created desc);
    create table if not exists tries (            -- wrong passwords, kept for a day
      id text not null,
      who text not null,
      at timestamptz not null default now()
    );
    create index if not exists tries_who on tries (who, at);
    -- Tablea was spelled tablia before
    update orders set details = replace(replace(details::text, 'tablia', 'tablea'), 'Tablia', 'Tablea')::jsonb where details::text ilike '%tablia%';
    update settings set data = replace(data::text, 'tablia', 'tablea')::jsonb where data::text like '%tablia%';`);
});

const within = async (from, work) => {
  const db = await from.connect();
  try {
    await db.query("begin");
    const result = await work(db);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback").catch(() => {});
    throw error;
  } finally {
    db.release();
  }
};

export const query = async (text, values) => (await (await connect()).query(text, values)).rows;
// Everything in work is saved together, or not at all
export const together = async work => within(await connect(), work);
