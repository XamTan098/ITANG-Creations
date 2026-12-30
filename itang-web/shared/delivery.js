// Everything about delivery: the couriers, their fees and days, and when an order arrives.
// Shared by the shop, the admin site and the server, so all three always agree.
//
//   Within Butuan City    free, and it arrives today or tomorrow while stock lasts
//   Outside Butuan City   by courier. The customer pays the fee together with the jars,
//                         and gets the expected arrival by text after the order is confirmed.
import { DAYS } from "./products.js";

// The heaviest parcel of each step, in kilos. The fees below follow the same order.
export const WEIGHTS = [0.5, 1, 3, 4, 5, 6, 7, 8, 9, 10];

// Fees in pesos for a parcel sent from Mindanao, and the usual days on the way.
// Checked on December 30, 2026. Fees change, so the team can type new ones on the admin
// page, under Settings. The first courier is the main one, because it is the cheaper one.
//   J&T Express: its price list for parcels from Mindanao
//   LBC Express: the cheapest box for each weight (Kilobox Mini, then an own box). LBC also
//   has soft pouches from 155 pesos, but those do not protect jars.
export const COURIERS = [
  {
    name: "J&T Express", site: "jtexpress.ph",
    fees: {
      Luzon: [105, 195, 215, 325, 370, 435, 505, 575, 645, 715],
      Visayas: [105, 175, 195, 285, 370, 435, 505, 575, 645, 715],
      Mindanao: [85, 155, 180, 270, 360, 435, 505, 575, 645, 715],
      Island: [115, 185, 205, 295, 380, 445, 515, 585, 655, 725]
    },
    days: { Luzon: [3, 7], Visayas: [3, 7], Mindanao: [1, 5], Island: [5, 6] }
  },
  {
    name: "LBC Express", site: "lbcexpress.com",
    fees: {
      Luzon: [215, 215, 335, 448, 555, 672, 784, 896, 1008, 1120],
      Visayas: [215, 215, 335, 448, 555, 672, 784, 896, 1008, 1120],
      Mindanao: [215, 215, 335, 448, 555, 672, 784, 896, 1008, 1120],
      Island: [215, 215, 335, 448, 555, 672, 784, 896, 1008, 1120]
    },
    days: { Luzon: [4, 12], Visayas: [4, 12], Mindanao: [4, 12], Island: [3, 20] }
  }
];
export const AREAS = Object.keys(COURIERS[0].fees);

// What the packing weighs in grams: one empty jar, and the box with its padding.
// Weigh a packed box once and correct these, because the fee depends on them.
export const PACKING = { jar: 40, box: 150 };

// The provinces by the area that the courier charges for. Island is for places that need a boat or a detour.
const PLACES = {
  Luzon: ["Metro Manila", "Abra", "Albay", "Aurora", "Bataan", "Batangas", "Benguet", "Bulacan", "Cagayan", "Camarines Norte",
    "Camarines Sur", "Catanduanes", "Cavite", "Ifugao", "Ilocos Norte", "Ilocos Sur", "Isabela", "Kalinga", "La Union", "Laguna",
    "Marinduque", "Masbate", "Nueva Ecija", "Nueva Vizcaya", "Occidental Mindoro", "Oriental Mindoro", "Pampanga", "Pangasinan",
    "Quezon", "Quirino", "Rizal", "Sorsogon", "Tarlac", "Zambales"],
  Visayas: ["Aklan", "Antique", "Biliran", "Bohol", "Capiz", "Cebu", "Eastern Samar", "Iloilo", "Leyte", "Negros Occidental",
    "Negros Oriental", "Northern Samar", "Palawan", "Samar", "Southern Leyte"],
  Mindanao: ["Agusan del Norte", "Agusan del Sur", "Bukidnon", "Cotabato", "Davao de Oro", "Davao del Norte", "Davao del Sur",
    "Davao Occidental", "Davao Oriental", "Lanao del Norte", "Lanao del Sur", "Maguindanao del Norte", "Maguindanao del Sur",
    "Misamis Occidental", "Misamis Oriental", "Sarangani", "South Cotabato", "Sultan Kudarat", "Surigao del Norte (mainland)",
    "Surigao del Sur", "Zamboanga del Norte", "Zamboanga del Sur", "Zamboanga Sibugay"],
  Island: ["Apayao", "Basilan", "Batanes", "Camiguin", "Dinagat Islands", "Guimaras", "Mountain Province", "Romblon",
    "Siargao Island", "Siquijor", "Sulu", "Tawi-Tawi"]
};
// Metro Manila first, because it is not a province, then the rest from A to Z
export const PROVINCES = Object.values(PLACES).flat().sort((a, b) => (b === "Metro Manila") - (a === "Metro Manila") || a.localeCompare(b));
export const areaOf = province => AREAS.find(a => PLACES[a].includes(province));

/* ---- What the team set on the admin page ---- */

const starting = structuredClone(COURIERS.map(c => c.fees));
let main = COURIERS[0];
export const courierOf = name => COURIERS.find(c => c.name === name);
export const mainCourier = () => main;

export const useDelivery = (saved = {}) => {
  main = courierOf(saved.courier) || COURIERS[0];
  COURIERS.forEach((c, i) => AREAS.forEach(area => {
    const list = saved.fees?.[c.name]?.[area];
    c.fees[area] = starting[i][area].map((fee, n) => Number.isInteger(list?.[n]) && list[n] > 0 && list[n] <= 9999 ? list[n] : fee);
  }));
};

/* ---- Fees ---- */

// The weight of the packed order in grams. sizeOf finds the size of a jar by its id.
export const weigh = (items, sizeOf) => items.length
  ? items.reduce((sum, [id, n]) => sum + n * (parseInt(sizeOf(id).amount, 10) + PACKING.jar), PACKING.box) : 0;
// An order that is heavier than the heaviest parcel goes out in more than one parcel
export const courierFee = (grams, area, courier = main) => {
  const fees = courier.fees[area], most = WEIGHTS.at(-1) * 1000;
  if (!fees || !grams) return 0;
  const rest = grams % most;
  return Math.floor(grams / most) * fees.at(-1) + (rest ? fees[WEIGHTS.findIndex(w => rest <= w * 1000)] : 0);
};
export const kilos = grams => `${(Math.ceil(grams / 100) / 10).toLocaleString("en-PH")} kg`;

/* ---- When an order arrives. Days have the form "2026-12-30". ---- */

export const plusDays = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const isOpen = day => !DAYS.closed.includes(new Date(day).getUTCDay());
const nextOpen = day => { do day = plusDays(day, 1); while (!isOpen(day)); return day; };

// Within the city: today or the next open day. By courier: the days on the way,
// counted from the next open day, when we bring the parcel to the courier.
export const expectIn = today => ({ from: isOpen(today) ? today : nextOpen(today), to: nextOpen(today) });
export const expectBy = (courier, area, sent) => {
  const [least, most] = courier.days[area] || courier.days.Island;
  return { from: plusDays(sent, least), to: plusDays(sent, most) };
};
export const firstExpected = (o, today) => o.way !== "Delivery" ? null : o.outside
  ? expectBy(courierOf(o.courier) || main, areaOf(o.province), nextOpen(today)) : expectIn(today);

const say = (day, words) => new Date(day + "T00:00").toLocaleDateString("en-PH", words);
const SHORT = { weekday: "short", month: "short", day: "numeric" };
// "today or tomorrow", "Sat, Jan 2" or "Jan 3 to Jan 7". A courier can come on any day
// between the two, and in the city it is one of the two.
export const whenText = ({ from, to }, today, courier) => {
  const tomorrow = plusDays(today, 1);
  const name = day => day === today ? "today" : day === tomorrow ? `tomorrow, ${say(day, SHORT)}` : say(day, SHORT);
  if (from >= to || to <= today) return name(to);
  if (from < today || (courier && from === today && to > tomorrow)) return `by ${name(to)}`;
  if (from === today) return `today or ${to === tomorrow ? name(to) : `on ${name(to)}`}`;
  return `${say(from, { month: "short", day: "numeric" })} to ${say(to, { month: "short", day: "numeric" })}`;
};
