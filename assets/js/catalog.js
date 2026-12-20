/* MG. Pack Commercial Product Catalogue & Configuration
   Single source of truth for search, SKU cards, quote basket, bundles & forms. */
window.MGPACK_CONFIG = {
  brandName: 'MG. Pack',
  domain: 'https://mgpack.com.au',
  phoneRaw: '+61433867879',
  phoneDisplay: '+61 433 867 879',
  whatsappNumber: '61433867879',
  email: 'contact@mgpack.com.au',
  address: {
    street: '491 Derrimut Rd',
    locality: 'Tarneit',
    region: 'VIC',
    regionFull: 'Victoria',
    postalCode: '3209',
    country: 'Australia',
    full: '491 Derrimut Rd, Tarneit VIC 3209, Australia'
  },
  gtmId: 'GTM-P239HW3R',
  // Retains original Hostinger PocketBase collection endpoint when hosted there,
  // and falls back seamlessly to FormSubmit AJAX on static hosting (GitHub Pages / Cloudflare / Netlify).
  pocketbaseEndpoint: '/hcgi/platform/api/collections/packaging_enquiries/records',
  staticFormEndpoint: 'https://formsubmit.co/ajax/contact@mgpack.com.au'
};

window.MGPACK_CATEGORIES = [
  {
    slug: 'plastic-containers',
    name: 'Plastic Containers',
    tag: 'PACK & SERVE',
    url: 'products/plastic-containers.html',
    image: 'assets/images/plastic-containers.jpg',
    shortDesc: 'Leak-resistant rectangular takeaway containers, round deli tubs, and sauce cups built for hot mains and cold prep.',
    countLabel: '6 trade lines'
  },
  {
    slug: 'aluminum-foil-trays',
    name: 'Aluminum Foil & Trays',
    tag: 'PREP & PROTECT',
    url: 'products/aluminum-foil-trays.html',
    image: 'assets/images/aluminum-foil-trays.jpg',
    shortDesc: 'Heavy-duty commercial foil rolls, oven-safe catering trays, and matching lids for baking, roasting, and hot delivery.',
    countLabel: '5 trade lines'
  },
  {
    slug: 'food-handling-gloves',
    name: 'Food-Handling Gloves',
    tag: 'HANDLE & HOLD',
    url: 'products/food-handling-gloves.html',
    image: 'assets/images/food-handling-gloves.jpg',
    shortDesc: 'Powder-free HACCP-visible blue nitrile, vinyl, and PE food-prep gloves engineered for fast commercial kitchen service.',
    countLabel: '5 trade lines'
  },
  {
    slug: 'cling-wrap',
    name: 'Cling Wrap',
    tag: 'COVER & WRAP',
    url: 'products/cling-wrap.html',
    image: 'assets/images/cling-wrap.jpg',
    shortDesc: 'High-clarity commercial catering cling film with built-in slide cutters for cold rooms, gastronorm pans, and daily prep.',
    countLabel: '4 trade lines'
  }
];

window.MGPACK_PRODUCTS = [
  // PLASTIC CONTAINERS (6)
  {
    sku: 'MGP-PC-500R',
    name: '500ml Rectangular Takeaway Container + Clear Lid',
    category: 'plastic-containers',
    categoryName: 'Plastic Containers',
    subGroup: 'Rectangular Containers',
    image: 'assets/images/plastic-containers.jpg',
    dimensions: '175 × 120 × 40mm',
    material: 'BPA-Free Food-Grade PP (Black Base / Clear Lid)',
    badges: ['Microwave Safe', 'Freezer Safe', 'Stackable'],
    uoms: ['Carton of 500', 'Sleeve of 50'],
    summary: 'Ideal for entrées, sides, rice portions, and single-serve salads with a tight snap-seal rim.'
  },
  {
    sku: 'MGP-PC-750R',
    name: '750ml Rectangular Takeaway Container + Clear Lid',
    category: 'plastic-containers',
    categoryName: 'Plastic Containers',
    subGroup: 'Rectangular Containers',
    image: 'assets/images/plastic-containers.jpg',
    dimensions: '175 × 120 × 56mm',
    material: 'BPA-Free Food-Grade PP (Black or Clear)',
    badges: ['Best Seller', 'Microwave Safe', 'Leak-Resistant'],
    uoms: ['Carton of 500', 'Sleeve of 50'],
    summary: 'Melbourne hospitality standard for curries, stir-fries, pasta, and Uber Eats / DoorDash delivery mains.'
  },
  {
    sku: 'MGP-PC-1000R',
    name: '1000ml Deep Rectangular Container + Clear Lid',
    category: 'plastic-containers',
    categoryName: 'Plastic Containers',
    subGroup: 'Rectangular Containers',
    image: 'assets/images/plastic-containers.jpg',
    dimensions: '175 × 120 × 70mm',
    material: 'Heavy-Wall Food-Grade PP',
    badges: ['Heavy Duty', 'Microwave Safe', 'Delivery Ready'],
    uoms: ['Carton of 500', 'Sleeve of 50'],
    summary: 'Generous family-share and large main-meal container designed to prevent lid pop-off during courier transit.'
  },
  {
    sku: 'MGP-PC-440D',
    name: '440ml Round Deli Tub + Tamper-Fit Lid',
    category: 'plastic-containers',
    categoryName: 'Plastic Containers',
    subGroup: 'Round & Deli Tubs',
    image: 'assets/images/plastic-containers.jpg',
    dimensions: 'Ø118 × 66mm',
    material: 'High-Clarity Food-Grade Polypropylene',
    badges: ['Soups & Sauces', 'Freezer Safe', 'Clear View'],
    uoms: ['Carton of 500', 'Sleeve of 50'],
    summary: 'Ribbed round deli tub engineered for hot soups, gravies, chutneys, raita, and chilled deli prep.'
  },
  {
    sku: 'MGP-PC-700D',
    name: '700ml Round Bowl Container + Vented Lid',
    category: 'plastic-containers',
    categoryName: 'Plastic Containers',
    subGroup: 'Round & Deli Tubs',
    image: 'assets/images/plastic-containers.jpg',
    dimensions: 'Ø148 × 62mm',
    material: 'Heavy-Grade Black PP Base / Clear Lid',
    badges: ['Noodles & Bowls', 'Heat Resistant', 'Stackable'],
    uoms: ['Carton of 300', 'Sleeve of 50'],
    summary: 'Wide-mouth presentation bowl ideal for laksa, ramen, biryani, poke bowls, and gourmet salads.'
  },
  {
    sku: 'MGP-PC-070S',
    name: '70ml Sauce & Portion Cup + Hinged / Snap Lid',
    category: 'plastic-containers',
    categoryName: 'Plastic Containers',
    subGroup: 'Sauce & Portion Cups',
    image: 'assets/images/plastic-containers.jpg',
    dimensions: 'Ø62 × 36mm',
    material: 'Crystal-Clear Food-Grade PP',
    badges: ['Spill-Tight', 'Dips & Dressings'],
    uoms: ['Carton of 1000', 'Sleeve of 100'],
    summary: 'Compact portion control cups for dipping sauces, aioli, dressings, soy, and condiments.'
  },

  // ALUMINUM FOIL & TRAYS (5)
  {
    sku: 'MGP-AF-44150',
    name: 'Commercial Heavy-Duty Aluminum Foil Roll 44cm × 150m',
    category: 'aluminum-foil-trays',
    categoryName: 'Aluminum Foil & Trays',
    subGroup: 'Commercial Foil Rolls',
    image: 'assets/images/aluminum-foil-trays.jpg',
    dimensions: '440mm × 150m (Heavy Gauge)',
    material: 'Commercial Food-Grade Aluminum Alloy',
    badges: ['Best Seller', 'Dispenser Box', 'Oven & Grill'],
    uoms: ['Carton of 6 Rolls', 'Single Roll Box'],
    summary: 'Tear-resistant heavy-duty kitchen foil built for covering gastronorm trays, roasting, and char-grill wrapping.'
  },
  {
    sku: 'MGP-AF-30150',
    name: 'All-Purpose Catering Aluminum Foil Roll 30cm × 150m',
    category: 'aluminum-foil-trays',
    categoryName: 'Aluminum Foil & Trays',
    subGroup: 'Commercial Foil Rolls',
    image: 'assets/images/aluminum-foil-trays.jpg',
    dimensions: '300mm × 150m (Standard Gauge)',
    material: 'Food-Grade Aluminum Foil',
    badges: ['Dispenser Box', 'Prep & Line'],
    uoms: ['Carton of 6 Rolls', 'Single Roll Box'],
    summary: 'Versatile 30cm roll with built-in serrated metal cutter edge for everyday bench wrapping and lining.'
  },
  {
    sku: 'MGP-AF-440T',
    name: 'Rectangular Foil Takeaway Tray (440ml) + Board Lid',
    category: 'aluminum-foil-trays',
    categoryName: 'Aluminum Foil & Trays',
    subGroup: 'Takeaway Foil Trays',
    image: 'assets/images/aluminum-foil-trays.jpg',
    dimensions: '146 × 120 × 42mm',
    material: 'Rigid Aluminum Foil + Foil-Lined Board Lid',
    badges: ['Oven Safe', 'Heat Retention'],
    uoms: ['Carton of 500 (Trays + Lids)', 'Pack of 100'],
    summary: 'Classic small rectangular takeaway foil tray that locks in heat for baked pasta, curries, and pies.'
  },
  {
    sku: 'MGP-AF-850T',
    name: 'Large Foil Takeaway Tray (850ml) + Board Lid',
    category: 'aluminum-foil-trays',
    categoryName: 'Aluminum Foil & Trays',
    subGroup: 'Takeaway Foil Trays',
    image: 'assets/images/aluminum-foil-trays.jpg',
    dimensions: '205 × 140 × 48mm',
    material: 'Heavy-Gauge Aluminum + Fold-Over Rim',
    badges: ['High Demand', 'Oven & Freezer', 'Recyclable'],
    uoms: ['Carton of 500 (Trays + Lids)', 'Pack of 100'],
    summary: 'High-volume main-meal aluminum tray with smooth curl rim for fast crimp sealing during peak dinner service.'
  },
  {
    sku: 'MGP-AF-HALF',
    name: 'Half-Size Gastronorm Catering Foil Tray + Foil Lid',
    category: 'aluminum-foil-trays',
    categoryName: 'Aluminum Foil & Trays',
    subGroup: 'Catering & Bain-Marie Trays',
    image: 'assets/images/aluminum-foil-trays.jpg',
    dimensions: '320 × 260 × 65mm (Half GN)',
    material: 'Extra-Heavy Catering Aluminum',
    badges: ['Bain-Marie Fit', 'Catering Grade', 'Recyclable'],
    uoms: ['Carton of 100 (Trays + Lids)', 'Pack of 25'],
    summary: 'Rigid half-size steam-table tray built for event catering, buffets, corporate platters, and family meal packs.'
  },

  // FOOD-HANDLING GLOVES (5)
  {
    sku: 'MGP-FG-NITM',
    name: 'Blue Nitrile Food-Handling Gloves — Powder-Free (Medium)',
    category: 'food-handling-gloves',
    categoryName: 'Food-Handling Gloves',
    subGroup: 'Nitrile Gloves',
    image: 'assets/images/food-handling-gloves.jpg',
    dimensions: 'Size M · Textured Fingertips · 100/Box',
    material: '100% Latex-Free Food-Grade Nitrile',
    badges: ['Best Seller', 'HACCP Blue', 'Latex-Free'],
    uoms: ['Carton of 10 Boxes (1,000)', 'Single Box of 100'],
    summary: 'Puncture-resistant blue nitrile gloves offering high visual traceability and grip for busy commercial prep lines.'
  },
  {
    sku: 'MGP-FG-NITL',
    name: 'Blue Nitrile Food-Handling Gloves — Powder-Free (Large)',
    category: 'food-handling-gloves',
    categoryName: 'Food-Handling Gloves',
    subGroup: 'Nitrile Gloves',
    image: 'assets/images/food-handling-gloves.jpg',
    dimensions: 'Size L · Textured Fingertips · 100/Box',
    material: '100% Latex-Free Food-Grade Nitrile',
    badges: ['HACCP Blue', 'Oil & Grease Safe', 'Latex-Free'],
    uoms: ['Carton of 10 Boxes (1,000)', 'Single Box of 100'],
    summary: 'Durable large-fit nitrile gloves resisting cooking oils, marinades, and sharp packaging edges without tearing.'
  },
  {
    sku: 'MGP-FG-NITXL',
    name: 'Blue Nitrile Food-Handling Gloves — Powder-Free (S / XL)',
    category: 'food-handling-gloves',
    categoryName: 'Food-Handling Gloves',
    subGroup: 'Nitrile Gloves',
    image: 'assets/images/food-handling-gloves.jpg',
    dimensions: 'Sizes Small & Extra-Large · 100/Box',
    material: '100% Latex-Free Food-Grade Nitrile',
    badges: ['Full Size Run', 'HACCP Blue'],
    uoms: ['Carton of 10 Boxes (1,000)', 'Mixed Size Carton'],
    summary: 'Complete your kitchen glove station with Small and Extra-Large cartons — specify size breakdown in your quote.'
  },
  {
    sku: 'MGP-FG-VIN',
    name: 'Clear / Blue Vinyl Food-Prep Gloves — Powder-Free',
    category: 'food-handling-gloves',
    categoryName: 'Food-Handling Gloves',
    subGroup: 'Vinyl Gloves',
    image: 'assets/images/food-handling-gloves.jpg',
    dimensions: 'Sizes S / M / L / XL · 100/Box',
    material: 'Food-Contact Grade PVC Vinyl (Latex-Free)',
    badges: ['Cost Effective', 'Fast Changeover'],
    uoms: ['Carton of 10 Boxes (1,000)', 'Single Box of 100'],
    summary: 'Economical smooth-fit vinyl gloves designed for rapid sandwich assembly, café counters, and frequent changeovers.'
  },
  {
    sku: 'MGP-FG-PE',
    name: 'Embossed PE Disposable Food-Prep Gloves',
    category: 'food-handling-gloves',
    categoryName: 'Food-Handling Gloves',
    subGroup: 'PE Prep Gloves',
    image: 'assets/images/food-handling-gloves.jpg',
    dimensions: 'One Size / Large · 100/Pack',
    material: 'Embossed Food-Safe Polyethylene',
    badges: ['High-Volume Value', 'Quick Slip-On'],
    uoms: ['Carton of 10,000 (100 Packs)', 'Pack of 1,000'],
    summary: 'Lightweight slip-on poly gloves for delis, bakeries, salad bars, and ultra-fast single-task food handling.'
  },

  // CLING WRAP (4)
  {
    sku: 'MGP-CW-45600',
    name: 'Commercial Catering Cling Wrap 45cm × 600m (Dispenser Box)',
    category: 'cling-wrap',
    categoryName: 'Cling Wrap',
    subGroup: 'Catering Dispenser Rolls',
    image: 'assets/images/cling-wrap.jpg',
    dimensions: '450mm × 600m · Slide-Cutter Box',
    material: 'High-Clarity Food-Grade Catering Film',
    badges: ['Best Seller', 'Slide Cutter', '600m Length'],
    uoms: ['Carton of 4 Rolls', 'Single Dispenser Roll'],
    summary: 'Wide 45cm hospitality standard that spans full-size gastronorm pans and prep trays in a single smooth pull.'
  },
  {
    sku: 'MGP-CW-33600',
    name: 'Commercial Catering Cling Wrap 33cm × 600m (Dispenser Box)',
    category: 'cling-wrap',
    categoryName: 'Cling Wrap',
    subGroup: 'Catering Dispenser Rolls',
    image: 'assets/images/cling-wrap.jpg',
    dimensions: '330mm × 600m · Slide-Cutter Box',
    material: 'High-Clarity Food-Grade Catering Film',
    badges: ['Bench Essential', 'High Cling Seal'],
    uoms: ['Carton of 4 Rolls', 'Single Dispenser Roll'],
    summary: 'Everyday prep-bench width for wrapping bowls, half-trays, sliced produce, and plated pass orders.'
  },
  {
    sku: 'MGP-CW-45300',
    name: 'Compact Kitchen Cling Wrap 45cm × 300m',
    category: 'cling-wrap',
    categoryName: 'Cling Wrap',
    subGroup: 'Compact Rolls',
    image: 'assets/images/cling-wrap.jpg',
    dimensions: '450mm × 300m · Serrated Cutter Box',
    material: 'Food-Grade High-Stretch Cling Film',
    badges: ['Tight Bench Fit', 'Cold-Room Ready'],
    uoms: ['Carton of 6 Rolls', 'Single Roll Box'],
    summary: 'Lighter dispenser roll footprint for food trucks, tight café kitchens, and mobile catering benches.'
  },
  {
    sku: 'MGP-CW-PERF',
    name: 'Refill Catering Cling Film Core Roll 45cm × 600m',
    category: 'cling-wrap',
    categoryName: 'Cling Wrap',
    subGroup: 'Dispenser Refills',
    image: 'assets/images/cling-wrap.jpg',
    dimensions: '450mm × 600m · Universal Core',
    material: 'Commercial Food-Grade Cling Film',
    badges: ['Refill Value', 'Wall-Dispenser Fit'],
    uoms: ['Carton of 4 Refill Rolls'],
    summary: 'Designed for kitchens running stainless-steel or heavy plastic wrapmaster dispensers — less box waste, better value.'
  }
];

window.MGPACK_BUNDLES = {
  'restaurant-starter': {
    label: 'Restaurant & Café Core Essentials Bundle',
    items: [
      { sku: 'MGP-PC-750R', uom: 'Carton of 500', qty: 2 },
      { sku: 'MGP-AF-44150', uom: 'Carton of 6 Rolls', qty: 1 },
      { sku: 'MGP-FG-NITM', uom: 'Carton of 10 Boxes (1,000)', qty: 1 },
      { sku: 'MGP-CW-45600', uom: 'Carton of 4 Rolls', qty: 1 }
    ]
  },
  'takeaway-catering': {
    label: 'Takeaway, Delivery & Catering High-Volume Bundle',
    items: [
      { sku: 'MGP-PC-750R', uom: 'Carton of 500', qty: 3 },
      { sku: 'MGP-PC-1000R', uom: 'Carton of 500', qty: 2 },
      { sku: 'MGP-PC-070S', uom: 'Carton of 1000', qty: 1 },
      { sku: 'MGP-AF-850T', uom: 'Carton of 500 (Trays + Lids)', qty: 2 },
      { sku: 'MGP-AF-HALF', uom: 'Carton of 100 (Trays + Lids)', qty: 1 }
    ]
  }
};
