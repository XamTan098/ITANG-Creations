// Everything the page says about the products lives here.
// To change a size, a description or a picture, edit this file only.
// price is in pesos for one jar.
// scale sets how big the picture is drawn for that size (1 = fills the frame).
// STOCK (below the products) is how many jars of each size there are at the start.
export const PRODUCTS = [
  {
    id: "peanut-butter",
    name: "Peanut butter",
    image: "images/peanut-butter.webp",
    alt: "Jar of ITANG Peanut Creations peanut butter with a yellow lid",
    text: "Roasted peanuts ground into a spread. Put it on warm pandesal, or stir it into kare-kare sauce.",
    unit: "jar",
    sizes: [
      { label: "Small", amount: "200 g", price: 120, scale: 0.78 },
      { label: "Medium", amount: "350 g", price: 170, scale: 0.9 },
      { label: "Large", amount: "500 g", price: 200, scale: 1.04 }
    ],
    ideas: {
      title: "More than a sandwich spread",
      text: "One jar covers breakfast, baon and merienda.",
      list: [
        {
          name: "Pandesal",
          how: "Spread it thick on warm bread, with sliced banana if you like.",
          image: "images/ideas/pandesal.jpg",
          alt: "Freshly baked pandesal rolls",
          credit: "dbgg1979",
          source: "https://www.flickr.com/photos/dbgg1979/4162207501"
        },
        {
          name: "Sandwich",
          how: "Spread it between two slices of bread for an easy baon.",
          image: "images/ideas/sandwich.jpg",
          alt: "Peanut butter sandwich cut into pieces on a plate",
          credit: "David Rader II",
          source: "https://www.flickr.com/photos/chexed/4347664093"
        },
        {
          name: "Crackers",
          how: "Sandwich it between two crackers, with a little jam if you like.",
          image: "images/ideas/crackers.jpg",
          alt: "Round crackers filled with peanut butter and jam",
          credit: "Matt",
          source: "https://www.flickr.com/photos/mattedesign/20800198351"
        },
        {
          name: "Peanut butter cookies",
          how: "Mix with sugar and egg, press with a fork and bake.",
          image: "images/ideas/peanut-butter-cookies.jpg",
          alt: "Three peanut butter cookies on a plate",
          credit: "Aimee Plesa",
          source: "https://www.flickr.com/photos/aimeeplesa/5044666692"
        }
      ]
    }
  },
  {
    id: "tablea-discs",
    name: "Tablea discs",
    image: "images/tablea-discs.webp",
    alt: "Clear wide-mouth jar of ITANG tablea discs with a yellow lid",
    text: "Roasted cacao, ground and pressed into rounds. Drop them in hot water and whisk for tsokolate.",
    unit: "jar",
    sizes: [
      { label: "Small", amount: "200 g", price: 180, scale: 0.78 },
      { label: "Medium", amount: "350 g", price: 290, scale: 0.9 },
      { label: "Large", amount: "500 g", price: 390, scale: 1.04 }
    ],
    ideas: {
      title: "Drop, melt and stir",
      text: "Real cacao flavor for rainy mornings and cold nights.",
      list: [
        {
          name: "Tsokolate",
          how: "Melt in hot water or milk, then whisk until it foams.",
          image: "images/ideas/tsokolate.jpg",
          alt: "Cup of thick tsokolate beside a wrapped suman",
          credit: "George Parrilla",
          source: "https://www.flickr.com/photos/georgeparrilla/3037179627"
        },
        {
          name: "Champorado",
          how: "Cook with malagkit rice and top with milk or tuyo.",
          image: "images/ideas/champorado.jpg",
          alt: "Bowl of champorado with milk",
          credit: "Ade Magnaye",
          source: "https://www.flickr.com/photos/darkspear/15099370827"
        },
        {
          name: "Suman at mangga",
          how: "Serve thick tsokolate for dipping suman and ripe mango.",
          image: "images/ideas/suman-mangga.jpg",
          alt: "Plate of suman and ripe mango with a cup of tsokolate",
          credit: "Yvette  Tan",
          source: "https://www.flickr.com/photos/glossmania/8740127439"
        },
        {
          name: "Mocha",
          how: "Stir a melted disc into your morning coffee.",
          image: "images/ideas/mocha.jpg",
          alt: "Cup of mocha with latte art",
          credit: "Ryan Snyder",
          source: "https://www.flickr.com/photos/ryansnyder/3312951384"
        }
      ]
    }
  },
  {
    id: "tablea-powder",
    name: "Tablea powder",
    image: "images/tablea-powder.webp",
    alt: "Clear jar of ITANG tablea powder with a yellow lid",
    text: "The same cacao in powder form. It mixes faster, and it is easier to measure for baking and champorado.",
    unit: "jar",
    sizes: [
      { label: "Small", amount: "200 g", price: 180, scale: 0.78 },
      { label: "Medium", amount: "350 g", price: 290, scale: 0.9 },
      { label: "Large", amount: "500 g", price: 390, scale: 1.04 }
    ],
    ideas: {
      title: "Ready to scoop and bake",
      text: "No chopping. Measure it straight into the bowl.",
      list: [
        {
          name: "Brownies",
          how: "Use it as the cocoa in your batter.",
          image: "images/ideas/brownies.jpg",
          alt: "Chocolate brownie dusted with cocoa",
          credit: "demi",
          source: "https://www.flickr.com/photos/vaionnoth/8289128862"
        },
        {
          name: "Chocolate polvoron",
          how: "Mix into the toasted flour, or into a chocolate coating.",
          image: "images/ideas/polvoron.jpg",
          alt: "Chocolate-coated polvoron with a bite taken out",
          credit: "Twinkle Enyong",
          source: "https://www.flickr.com/photos/twinx_doggies/17740120426"
        },
        {
          name: "Iced chocolate",
          how: "Dissolve in a little hot water, then add cold milk and ice.",
          image: "images/ideas/iced-chocolate.jpg",
          alt: "Tall glass of iced chocolate",
          credit: "Tilemahos Efthimiadis",
          source: "https://www.flickr.com/photos/telemax/4373153169"
        },
        {
          name: "Oatmeal",
          how: "Stir in a spoonful while it cooks and sweeten to taste.",
          image: "images/ideas/oatmeal.jpg",
          alt: "Bowl of oatmeal with blueberries",
          credit: "TheCulinaryGeek",
          source: "https://www.flickr.com/photos/preppybyday/5076894938"
        }
      ]
    }
  }
];

// What customers told us, translated. Each comment has a photo behind it in images/people.
export const COMMENTS = [
  {
    name: "Emman", product: "Peanut butter", stars: 5, image: "images/people/peanut-spread.webp",
    text: "The peanut butter tastes really good! It’s creamy, delicious, and not overly sweet. You can really taste the peanuts, and it goes perfectly with bread. Definitely worth buying again!"
  },
  {
    name: "Rosemary", product: "Tablea powder", stars: 5, image: "images/people/tsokolate.webp",
    text: "I love the rich chocolate flavor of the tablea! It has an authentic taste and makes a delicious hot chocolate drink. Perfect for relaxing in the morning or during rainy days. Highly recommended!"
  },
  {
    name: "Rosalia", product: "Peanut butter and tablea discs", stars: 5, image: "images/people/together.webp",
    text: "Both products are amazing! The peanut butter is smooth and flavorful, while the tablea has a rich and satisfying chocolate taste. You can tell that they’re made with quality ingredients. Will definitely order again!"
  }
];

// The Merienda bundles. The names show in the order and on the receipt.
// pair: 2 Large jars of one product come with 1 Small jar of it for free.
// trio: 1 Large jar of every product, with off taken from the price in pesos.
export const BUNDLES = {
  pair: { name: "Buy 2 Large, get 1 Small free" },
  trio: { name: "Large Trio", off: 100 }
};

// Jars of each size at the start. The team changes the real count on the admin page.
export const STOCK = 99;

// The days a customer can choose for pick-up, counted from today. Deliveries have no day to
// choose, see delivery.js. closed lists the days of the week without pick-ups and deliveries:
// 0 is Sunday, 6 is Saturday.
export const DAYS = { first: 1, last: 14, closed: [] };

// Orders are texted to the first number. The second one is the backup.
export const TEXT_NUMBERS = ["09270276021", "09686743634"];

// The 86 barangays of Butuan City (Philippine Standard Geographic Code, 2025)
export const BARANGAYS = [
  "Agao", "Agusan Pequeño", "Ambago", "Amparo", "Ampayon", "Anticala",
  "Antongalon", "Aupagan", "Baan KM 3", "Baan Riverside", "Babag", "Bading",
  "Bancasi", "Banza", "Baobaoan", "Basag", "Bayanihan", "Bilay",
  "Bit-os", "Bitan-agan", "Bobon", "Bonbon", "Bugabus", "Bugsukan",
  "Buhangin", "Cabcabon", "Camayahan", "Dagohoy", "Dankias", "De Oro",
  "Diego Silang", "Don Francisco", "Doongan", "Dulag", "Dumalagan", "Florida",
  "Golden Ribbon", "Holy Redeemer", "Humabon", "Imadejas", "Jose Rizal", "Kinamlutan",
  "Lapu-lapu", "Lemon", "Leon Kilat", "Libertad", "Limaha", "Los Angeles",
  "Lumbocan", "Maguinda", "Mahay", "Mahogany", "Maibu", "Mandamo",
  "Manila de Bugabus", "Maon", "Masao", "Maug", "New Society Village", "Nong-nong",
  "Obrero", "Ong Yiu", "Pagatpatan", "Pangabugan", "Pianing", "Pigdaulan",
  "Pinamanculan", "Port Poyohon", "Rajah Soliman", "Salvacion", "San Ignacio", "San Mateo",
  "San Vicente", "Santo Niño", "Sikatuna", "Silongan", "Sumile", "Sumilihon",
  "Tagabaca", "Taguibo", "Taligaman", "Tandang Sora", "Tiniwisan", "Tungao",
  "Urduja", "Villa Kananga"
];

// Where customers send e-payments. Cash is always the last choice on the order page.
// owner is the account name that the app shows. qr is a picture of the QR code from the
// app, such as "images/gcash-qr.png". While one is empty, the page leaves it out.
// digits says that the reference numbers of the app have no letters.
export const PAYMENTS = [
  { name: "GCash", type: "E-wallet", number: "09686743634", digits: true, owner: "ITANG's", qr: "images/gcash-qr.png" },
  { name: "Maya", type: "E-wallet", number: "09270276021", digits: false, owner: "ITANG's Creation", qr: "images/maya-qr.png" }
];
