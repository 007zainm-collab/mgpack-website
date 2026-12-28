/* MG. Pack Configuration, Live Supabase Credentials (Publishable Key Only)
   & Instant Fallback Defaults (synced live from Supabase mgpack_* tables on load) */
window.MGPACK_CONFIG = {
  brandName: 'MG. Pack',
  domain: 'https://mgpack.com.au',
  phoneRaw: '+61433283181',
  phoneDisplay: '0433 283 181',
  whatsappNumber: '61433283181',
  email: 'contact@mgpack.com.au',
  socials: { instagram: '', facebook: '', linkedin: '', tiktok: '', youtube: '', x: '' },
  tradingHours: 'Mon–Fri 8:30am–5:00pm AEST',
  serviceAreaNote: 'Melbourne & Victoria Wholesale Supply',
  address: {
    street: 'Derrimut Rd',
    locality: 'Tarneit',
    region: 'VIC',
    regionFull: 'Victoria',
    postalCode: '3029',
    country: 'Australia',
    full: 'Derrimut Rd, Tarneit VIC 3029'
  },
  gtmId: 'GTM-P239HW3R',
  // Supabase Backend (Publishable Key — safe for browser, protected by Postgres RLS)
  supabaseUrl: 'https://axxeitjgmbccwosmjkdm.supabase.co',
  supabaseKey: 'sb_publishable_emXsEVZWST_iRz8P9GIP7g_m9hWKZg0',
  storageBucket: 'mgpack-media',
  // Retained Hostinger PocketBase endpoint + Static FormSubmit email delivery
  pocketbaseEndpoint: '/hcgi/platform/api/collections/packaging_enquiries/records',
  staticFormEndpoint: 'https://formsubmit.co/ajax/contact@mgpack.com.au'
};

window.MGPACK_USE_WARM_MEDIA = false;
window.MGPACK_WARM_THEME_MEDIA = {
  hero: [
    { media_type: 'image', media_url: 'assets/images/warm-hero-maison.jpg', alt_text: 'MG. Pack sunlit travertine packaging collection with matte containers, foil trays, foil roll, and cling wrap', caption_top: 'Behind every great meal,', caption_bold: 'the right essentials.', link_url: 'products/index.html' },
    { media_type: 'image', media_url: 'assets/images/warm-maison-atelier.jpg', alt_text: 'Sunlit Melbourne hospitality packaging studio counter with containers and aluminum trays', caption_top: 'Curated for service,', caption_bold: 'built without compromise.', link_url: 'about.html' },
    { media_type: 'image', media_url: 'assets/images/warm-cat-containers.jpg', alt_text: 'Clear takeaway containers and round deli tubs on sunlit travertine', caption_top: 'Leak-resistant & stackable,', caption_bold: '500ml to 1000ml containers.', link_url: 'products/plastic-containers.html' },
    { media_type: 'image', media_url: 'assets/images/warm-cat-foil.jpg', alt_text: 'Fluted brushed aluminum catering trays and heavy-duty foil roll on oatmeal linen', caption_top: 'Oven-ready performance,', caption_bold: 'heavy-duty foil & trays.', link_url: 'products/aluminum-foil-trays.html' }
  ],
  categories: {
    'plastic-containers': 'assets/images/warm-cat-containers.jpg',
    'aluminum-foil-trays': 'assets/images/warm-cat-foil.jpg',
    'food-handling-gloves': 'assets/images/warm-cat-gloves.jpg',
    'cling-wrap': 'assets/images/warm-cat-wrap.jpg'
  }
};

window.MGPACK_CATEGORIES = [
  {
    slug: 'plastic-containers',
    name: 'Plastic Containers',
    tag: 'PACK & SERVE',
    url: 'products/plastic-containers.html',
    image: 'assets/images/warm-cat-containers.jpg',
    shortDesc: 'Leak-resistant rectangular takeaway containers, round deli tubs, and sauce cups for hot mains and cold prep.'
  },
  {
    slug: 'aluminum-foil-trays',
    name: 'Aluminum Foil & Trays',
    tag: 'PREP & PROTECT',
    url: 'products/aluminum-foil-trays.html',
    image: 'assets/images/warm-cat-foil.jpg',
    shortDesc: 'Heavy-duty commercial foil rolls, oven-safe catering trays, and matching lids for baking and hot takeaway.'
  },
  {
    slug: 'food-handling-gloves',
    name: 'Food-Handling Gloves',
    tag: 'HANDLE & HOLD',
    url: 'products/food-handling-gloves.html',
    image: 'assets/images/warm-cat-gloves.jpg',
    shortDesc: 'Powder-free HACCP blue nitrile, vinyl, and PE food-prep gloves for commercial kitchen service.'
  },
  {
    slug: 'cling-wrap',
    name: 'Cling Wrap',
    tag: 'COVER & WRAP',
    url: 'products/cling-wrap.html',
    image: 'assets/images/warm-cat-wrap.jpg',
    shortDesc: 'High-clarity commercial catering cling film with built-in slide cutters for coolrooms and daily prep.'
  }
];

// Instant initial fallback products (automatically replaced with live Supabase rows on page load)
window.MGPACK_PRICE_GUIDE = {
  'MGP-PP-500R': 44.00, 'MGP-PC-500R': 44.00,
  'MGP-PP-750R': 49.00, 'MGP-PC-750R': 49.00,
  'MGP-PP-1000R': 56.00, 'MGP-PC-1000R': 56.00,
  'MGP-PC-440D': 46.00,
  'MGP-PC-700D': 58.00,
  'MGP-PC-070S': 32.00,
  'MGP-AF-44150': 88.00,
  'MGP-AF-30150': 64.00,
  'MGP-AF-440T': 54.00,
  'MGP-AF-850T': 74.00,
  'MGP-AF-HALF': 68.00,
  'MGP-FG-NITM': 55.00,
  'MGP-FG-NITL': 55.00,
  'MGP-FG-NITXL': 56.00,
  'MGP-FG-VIN': 39.00,
  'MGP-FG-PE': 48.00,
  'MGP-CW-45600': 78.00,
  'MGP-CW-33600': 62.00,
  'MGP-CW-45300': 68.00,
  'MGP-CW-PERF': 72.00
};

window.MGPACK_PRODUCTS = [
  { sku: 'MGP-PP-500R', name: '500ml Rectangular Takeaway Container + Clear Lid', category: 'plastic-containers', categoryName: 'Plastic Containers', subGroup: 'Rectangular Containers', image: 'assets/images/prod-rect-500ml.jpg', sizeCapacity: '500ml (175 × 120 × 40mm)', recommendedUsage: 'Entrées, steamed rice, side salads, and single-serve dishes', dimensions: '175 × 120 × 40mm', material: 'BPA-Free Food-Grade PP', badges: ['Microwave Safe', 'Freezer Safe', 'Stackable'], uoms: ['Carton of 500', 'Sleeve of 50'], summary: 'Ideal for entrées, sides, rice portions, and single-serve salads with a tight snap-seal rim.', guidePriceAud: 44.00, isPopular: false },
  { sku: 'MGP-PP-750R', name: '750ml Rectangular Takeaway Container + Clear Lid', category: 'plastic-containers', categoryName: 'Plastic Containers', subGroup: 'Rectangular Containers', image: 'assets/images/prod-rect-750ml.jpg', sizeCapacity: '750ml (175 × 120 × 56mm)', recommendedUsage: 'Standard mains, curries, pasta, stir-fry, and delivery dishes', dimensions: '175 × 120 × 56mm', material: 'BPA-Free Food-Grade PP', badges: ['Best Seller', 'Microwave Safe', 'Leak-Resistant'], uoms: ['Carton of 500', 'Sleeve of 50'], summary: 'Melbourne hospitality standard for curries, stir-fries, pasta, and delivery mains.', guidePriceAud: 49.00, isPopular: true },
  { sku: 'MGP-PP-1000R', name: '1000ml Deep Rectangular Container + Clear Lid', category: 'plastic-containers', categoryName: 'Plastic Containers', subGroup: 'Rectangular Containers', image: 'assets/images/prod-rect-1000ml.jpg', sizeCapacity: '1000ml (175 × 120 × 70mm)', recommendedUsage: 'Large mains, biryani, family-share combos, and courier delivery', dimensions: '175 × 120 × 70mm', material: 'Heavy-Wall Food-Grade PP', badges: ['Heavy Duty', 'Microwave Safe', 'Delivery Ready'], uoms: ['Carton of 500', 'Sleeve of 50'], summary: 'Generous family-share and large main-meal container built for courier delivery.', guidePriceAud: 56.00, isPopular: true },
  { sku: 'MGP-PC-440D', name: '440ml Round Deli Tub + Tamper-Fit Lid', category: 'plastic-containers', categoryName: 'Plastic Containers', subGroup: 'Round & Deli Tubs', image: 'assets/images/prod-deli-tub-440ml.jpg', sizeCapacity: '440ml (Ø118 × 66mm)', recommendedUsage: 'Hot soups, gravies, chutneys, raita, and chilled deli prep', dimensions: 'Ø118 × 66mm', material: 'High-Clarity Polypropylene', badges: ['Soups & Sauces', 'Freezer Safe'], uoms: ['Carton of 500', 'Sleeve of 50'], summary: 'Ribbed round deli tub engineered for hot soups, gravies, chutneys, raita, and chilled prep.', isPopular: false },
  { sku: 'MGP-PC-700D', name: '700ml Round Bowl Container + Vented Lid', category: 'plastic-containers', categoryName: 'Plastic Containers', subGroup: 'Round & Deli Tubs', image: 'assets/images/prod-round-bowl-700ml.jpg', sizeCapacity: '700ml (Ø148 × 62mm)', recommendedUsage: 'Laksa, ramen, noodle soups, poke bowls, and salads', dimensions: 'Ø148 × 62mm', material: 'Heavy-Grade Black PP', badges: ['Noodles & Bowls', 'Heat Resistant'], uoms: ['Carton of 300', 'Sleeve of 50'], summary: 'Wide-mouth presentation bowl for laksa, ramen, biryani, poke bowls, and salads.', isPopular: false },
  { sku: 'MGP-PC-070S', name: '70ml Sauce & Portion Cup + Snap Lid', category: 'plastic-containers', categoryName: 'Plastic Containers', subGroup: 'Sauce & Portion Cups', image: 'assets/images/prod-sauce-cup-70ml.jpg', sizeCapacity: '70ml (Ø62 × 36mm)', recommendedUsage: 'Dipping sauces, aioli, dressings, soy, and chutneys', dimensions: 'Ø62 × 36mm', material: 'Crystal-Clear Food-Grade PP', badges: ['Spill-Tight', 'Dips & Dressings'], uoms: ['Carton of 1000', 'Sleeve of 100'], summary: 'Compact portion control cups for dipping sauces, aioli, dressings, soy, and condiments.', isPopular: false },
  { sku: 'MGP-AF-44150', name: 'Commercial Heavy-Duty Aluminum Foil Roll 44cm × 150m', category: 'aluminum-foil-trays', categoryName: 'Aluminum Foil & Trays', subGroup: 'Commercial Foil Rolls', image: 'assets/images/prod-foil-roll-44cm.jpg', sizeCapacity: '44cm × 150m (Heavy Gauge)', recommendedUsage: 'Roasting, gastronorm pan covers, braising, and char-grill wrapping', dimensions: '440mm × 150m (Heavy Gauge)', material: 'Commercial Food-Grade Aluminum', badges: ['Best Seller', 'Dispenser Box', 'Oven & Grill'], uoms: ['Carton of 6 Rolls', 'Single Roll Box'], summary: 'Tear-resistant heavy-duty kitchen foil for gastronorm trays, roasting, and char-grill wrapping.', isPopular: true },
  { sku: 'MGP-AF-30150', name: 'All-Purpose Catering Aluminum Foil Roll 30cm × 150m', category: 'aluminum-foil-trays', categoryName: 'Aluminum Foil & Trays', subGroup: 'Commercial Foil Rolls', image: 'assets/images/prod-foil-roll-30cm.jpg', sizeCapacity: '30cm × 150m (Standard Gauge)', recommendedUsage: 'Bench wrapping, prep lining, and hot sandwich/burger wrap', dimensions: '300mm × 150m (Standard Gauge)', material: 'Food-Grade Aluminum Foil', badges: ['Dispenser Box', 'Prep & Line'], uoms: ['Carton of 6 Rolls', 'Single Roll Box'], summary: 'Everyday 30cm roll with built-in serrated metal cutter edge for bench wrapping and lining.', isPopular: false },
  { sku: 'MGP-AF-440T', name: 'Rectangular Foil Takeaway Tray (440ml) + Board Lid', category: 'aluminum-foil-trays', categoryName: 'Aluminum Foil & Trays', subGroup: 'Takeaway Foil Trays', image: 'assets/images/prod-foil-tray-440ml.jpg', sizeCapacity: '440ml (146 × 120 × 42mm)', recommendedUsage: 'Baked sides, individual lasagne, pies, and oven-reheat takeaways', dimensions: '146 × 120 × 42mm', material: 'Rigid Aluminum + Board Lid', badges: ['Oven Safe', 'Heat Retention'], uoms: ['Carton of 500 (Trays + Lids)', 'Pack of 100'], summary: 'Classic small rectangular takeaway foil tray that locks in heat for baked pasta, curries, and pies.', isPopular: false },
  { sku: 'MGP-AF-850T', name: 'Large Foil Takeaway Tray (850ml) + Board Lid', category: 'aluminum-foil-trays', categoryName: 'Aluminum Foil & Trays', subGroup: 'Takeaway Foil Trays', image: 'assets/images/prod-foil-tray-850ml.jpg', sizeCapacity: '850ml (205 × 140 × 48mm)', recommendedUsage: 'Hot takeaway mains, baked pasta, curries, and roast portions', dimensions: '205 × 140 × 48mm', material: 'Heavy-Gauge Aluminum', badges: ['High Demand', 'Oven & Freezer'], uoms: ['Carton of 500 (Trays + Lids)', 'Pack of 100'], summary: 'High-volume main-meal aluminum tray with smooth curl rim for fast crimp sealing during dinner service.', isPopular: true },
  { sku: 'MGP-AF-HALF', name: 'Half-Size Gastronorm Catering Foil Tray + Foil Lid', category: 'aluminum-foil-trays', categoryName: 'Aluminum Foil & Trays', subGroup: 'Catering & Bain-Marie Trays', image: 'assets/images/prod-foil-tray-half-gn.jpg', sizeCapacity: 'Half GN (320 × 260 × 65mm)', recommendedUsage: 'Event catering, buffets, bain-marie warmers, and corporate platters', dimensions: '320 × 260 × 65mm (Half GN)', material: 'Extra-Heavy Catering Aluminum', badges: ['Bain-Marie Fit', 'Catering Grade'], uoms: ['Carton of 100 (Trays + Lids)', 'Pack of 25'], summary: 'Rigid half-size steam-table tray built for event catering, buffets, and corporate platters.', isPopular: false },
  { sku: 'MGP-FG-NITM', name: 'Blue Nitrile Food-Handling Gloves — Powder-Free (Medium)', category: 'food-handling-gloves', categoryName: 'Food-Handling Gloves', subGroup: 'Nitrile Gloves', image: 'assets/images/warm-cat-gloves.jpg', sizeCapacity: 'Size Medium (100/Box)', recommendedUsage: 'Hot pass, meat/seafood prep, oily marinades, and HACCP kitchens', dimensions: 'Size M · Textured Fingertips · 100/Box', material: '100% Latex-Free Nitrile', badges: ['Best Seller', 'HACCP Blue', 'Latex-Free'], uoms: ['Carton of 10 Boxes (1,000)', 'Single Box of 100'], summary: 'Puncture-resistant blue nitrile gloves offering high visual traceability and grip for busy prep lines.', isPopular: true },
  { sku: 'MGP-FG-NITL', name: 'Blue Nitrile Food-Handling Gloves — Powder-Free (Large)', category: 'food-handling-gloves', categoryName: 'Food-Handling Gloves', subGroup: 'Nitrile Gloves', image: 'assets/images/food-handling-gloves.jpg', sizeCapacity: 'Size Large (100/Box)', recommendedUsage: 'Heavy kitchen prep, grill line, meat trimming, and long shifts', dimensions: 'Size L · Textured Fingertips · 100/Box', material: '100% Latex-Free Nitrile', badges: ['HACCP Blue', 'Oil & Grease Safe'], uoms: ['Carton of 10 Boxes (1,000)', 'Single Box of 100'], summary: 'Durable large-fit nitrile gloves resisting cooking oils, marinades, and sharp packaging edges.', isPopular: false },
  { sku: 'MGP-FG-NITXL', name: 'Blue Nitrile Food-Handling Gloves — Powder-Free (S / XL)', category: 'food-handling-gloves', categoryName: 'Food-Handling Gloves', subGroup: 'Nitrile Gloves', image: 'assets/images/food-handling-gloves.jpg', sizeCapacity: 'Sizes S & XL (100/Box)', recommendedUsage: 'Full-team HACCP nitrile glove stations across commercial kitchens', dimensions: 'Sizes Small & Extra-Large · 100/Box', material: '100% Latex-Free Nitrile', badges: ['Full Size Run', 'HACCP Blue'], uoms: ['Carton of 10 Boxes (1,000)', 'Mixed Size Carton'], summary: 'Complete your kitchen glove station with Small and Extra-Large cartons.', isPopular: false },
  { sku: 'MGP-FG-VIN', name: 'Clear / Blue Vinyl Food-Prep Gloves — Powder-Free', category: 'food-handling-gloves', categoryName: 'Food-Handling Gloves', subGroup: 'Vinyl Gloves', image: 'assets/images/prod-gloves-vinyl-clear.jpg', sizeCapacity: 'Sizes S / M / L / XL (100/Box)', recommendedUsage: 'Café counters, sandwich bars, salad assembly, and rapid changeovers', dimensions: 'Sizes S / M / L / XL · 100/Box', material: 'Food-Contact PVC Vinyl', badges: ['Cost Effective', 'Fast Changeover'], uoms: ['Carton of 10 Boxes (1,000)', 'Single Box of 100'], summary: 'Economical smooth-fit vinyl gloves for rapid sandwich assembly, café counters, and frequent changeovers.', isPopular: false },
  { sku: 'MGP-FG-PE', name: 'Embossed PE Disposable Food-Prep Gloves', category: 'food-handling-gloves', categoryName: 'Food-Handling Gloves', subGroup: 'PE Prep Gloves', image: 'assets/images/prod-gloves-vinyl-clear.jpg', sizeCapacity: 'One Size / Large (100/Pack)', recommendedUsage: 'Bakeries, delis, salad bars, and rapid single-task grab-and-pack', dimensions: 'One Size / Large · 100/Pack', material: 'Embossed Food-Safe PE', badges: ['High-Volume Value', 'Quick Slip-On'], uoms: ['Carton of 10,000 (100 Packs)', 'Pack of 1,000'], summary: 'Lightweight slip-on poly gloves for delis, bakeries, salad bars, and rapid single-task handling.', isPopular: false },
  { sku: 'MGP-CW-45600', name: 'Commercial Catering Cling Wrap 45cm × 600m (Dispenser Box)', category: 'cling-wrap', categoryName: 'Cling Wrap', subGroup: 'Catering Dispenser Rolls', image: 'assets/images/warm-cat-wrap.jpg', sizeCapacity: '45cm × 600m (Slide-Cutter Box)', recommendedUsage: 'Full gastronorm pans, sheet trays, and coolroom overnight sealing', dimensions: '450mm × 600m · Slide-Cutter Box', material: 'High-Clarity Catering Film', badges: ['Best Seller', 'Slide Cutter', '600m Length'], uoms: ['Carton of 4 Rolls', 'Single Dispenser Roll'], summary: 'Wide 45cm hospitality standard that spans full-size gastronorm pans and prep trays in one pull.', isPopular: true },
  { sku: 'MGP-CW-33600', name: 'Commercial Catering Cling Wrap 33cm × 600m (Dispenser Box)', category: 'cling-wrap', categoryName: 'Cling Wrap', subGroup: 'Catering Dispenser Rolls', image: 'assets/images/prod-cling-wrap-33cm.jpg', sizeCapacity: '33cm × 600m (Slide-Cutter Box)', recommendedUsage: 'Prep bowls, half-trays, sliced produce, and plated pass orders', dimensions: '330mm × 600m · Slide-Cutter Box', material: 'High-Clarity Catering Film', badges: ['Bench Essential', 'High Cling Seal'], uoms: ['Carton of 4 Rolls', 'Single Dispenser Roll'], summary: 'Everyday prep-bench width for wrapping bowls, half-trays, sliced produce, and plated pass orders.', isPopular: false },
  { sku: 'MGP-CW-45300', name: 'Compact Kitchen Cling Wrap 45cm × 300m', category: 'cling-wrap', categoryName: 'Cling Wrap', subGroup: 'Compact Rolls', image: 'assets/images/warm-cat-wrap.jpg', sizeCapacity: '45cm × 300m (Compact Box)', recommendedUsage: 'Food trucks, tight café benches, and mobile catering kitchens', dimensions: '450mm × 300m · Serrated Cutter Box', material: 'Food-Grade High-Stretch Film', badges: ['Tight Bench Fit', 'Cold-Room Ready'], uoms: ['Carton of 6 Rolls', 'Single Roll Box'], summary: 'Lighter dispenser roll footprint for food trucks, tight café benches, and mobile catering.', isPopular: false },
  { sku: 'MGP-CW-PERF', name: 'Refill Catering Cling Film Core Roll 45cm × 600m', category: 'cling-wrap', categoryName: 'Cling Wrap', subGroup: 'Dispenser Refills', image: 'assets/images/cling-wrap.jpg', sizeCapacity: '45cm × 600m (Universal Core)', recommendedUsage: 'Stainless-steel bench and wall-mounted catering film dispensers', dimensions: '450mm × 600m · Universal Core', material: 'Commercial Cling Film', badges: ['Refill Value', 'Wall-Dispenser Fit'], uoms: ['Carton of 4 Refill Rolls'], summary: 'Designed for kitchens running stainless-steel or heavy plastic wrap dispensers.', isPopular: false }
];

window.MGPACK_BUNDLES = {
  'restaurant-starter': {
    label: 'Restaurant & Café Core Essentials Pack',
    items: [
      { sku: 'MGP-PP-750R', uom: 'Carton of 500', qty: 2 },
      { sku: 'MGP-AF-44150', uom: 'Carton of 6 Rolls', qty: 1 },
      { sku: 'MGP-FG-NITM', uom: 'Carton of 10 Boxes (1,000)', qty: 1 },
      { sku: 'MGP-CW-45600', uom: 'Carton of 4 Rolls', qty: 1 }
    ]
  },
  'takeaway-catering': {
    label: 'Takeaway, Delivery & Catering Bulk Pack',
    items: [
      { sku: 'MGP-PP-750R', uom: 'Carton of 500', qty: 3 },
      { sku: 'MGP-PP-1000R', uom: 'Carton of 500', qty: 2 },
      { sku: 'MGP-PC-070S', uom: 'Carton of 1000', qty: 1 },
      { sku: 'MGP-AF-850T', uom: 'Carton of 500 (Trays + Lids)', qty: 2 },
      { sku: 'MGP-AF-HALF', uom: 'Carton of 100 (Trays + Lids)', qty: 1 }
    ]
  }
};
