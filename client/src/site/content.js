// All the text of the public website pages lives here, so it is easy to edit.

export const site = {
  name: 'StockFlow',
  mark: 'S',
  eyebrow: 'Warehouse Management System',
  headline: 'Know what is in your warehouse, batch by batch',
  tagline:
    'StockFlow tracks every product, batch and expiry date, records every stock movement and tells you what to reorder before you run out.',
  demoHint: 'Demo accounts for admin, manager and staff are on the login page.',
  cta: { to: '/login', label: 'Try the demo' },
  bandTitle: 'See it working with demo data',
  footer: 'A warehouse and inventory management system built with React, Node.js and PostgreSQL.',

  nav: [
    { to: '/', label: 'Home' },
    { to: '/features', label: 'Features' },
    { to: '/how-to-use', label: 'How to use' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
  ],

  stats: [
    { value: '3', label: 'user roles' },
    { value: 'FEFO', label: 'first expiry, first out' },
    { value: '100%', label: 'movements recorded' },
    { value: 'QR', label: 'scan to select' },
  ],

  featuresLead: 'Everything a small warehouse needs to receive, store and issue stock without spreadsheets.',

  features: [
    {
      title: 'Batch and expiry tracking',
      text: 'Stock is stored per batch with its own expiry date, so you always know which units expire first.',
      points: ['Expired and expiring-soon lists for 30, 60 or 90 days', 'Batch numbers on every receipt and issue', 'Suited to pharma and food stock'],
    },
    {
      title: 'First expiry, first out',
      text: 'When stock is issued, StockFlow picks the batch that expires soonest and splits across batches when needed.',
      points: ['No manual batch selection', 'Less stock left to expire on the shelf', 'Stock can never go below zero'],
    },
    {
      title: 'Roles and permissions',
      text: 'Admin, manager and staff accounts each see and do only what their role allows.',
      points: ['Staff record stock in and out', 'Managers maintain products and suppliers', 'Admins manage users and delete records'],
    },
    {
      title: 'Barcode and QR scanning',
      text: 'Select a product by scanning its code with a phone camera, a webcam or a USB scanner.',
      points: ['A printable QR code for every product', 'Works in the browser, no app to install', 'Type the SKU if a camera is not available'],
    },
    {
      title: 'Live dashboard',
      text: 'Stock value, low-stock items and expiry counts on one screen, with charts of the last 14 days.',
      points: ['Low-stock list sorted by urgency', 'Stock in and stock out per day', 'Units by category'],
    },
    {
      title: 'Ask the assistant',
      text: 'Ask questions about your inventory in plain English and get answers from live data. It works out of the box, with no API key.',
      points: ['"Which products are low in stock?"', '"What should I reorder, and how many?"', 'Can be upgraded to an AI model by the owner', 'Reads data only and cannot change it'],
    },
    {
      title: 'Full movement history',
      text: 'Every receipt and issue is saved with the user, batch, quantity and time.',
      points: ['Filter by stock in or stock out', 'Notes for order and PO numbers', 'A clear audit trail'],
    },
    {
      title: 'Products, categories and suppliers',
      text: 'Keep product details, rack locations, prices and reorder levels in one place.',
      points: ['Search by name or SKU', 'Filter by category or low stock', 'Supplier contact details'],
    },
  ],

  audienceLead:
    'For any business that keeps stock in batches: distributors, medical stores, food and FMCG stockists, and small or medium warehouses.',

  audience: [
    { who: 'Warehouse staff', text: 'Record goods coming in and going out in a few clicks, and find any product by scanning its code.' },
    { who: 'Warehouse managers', text: 'Keep products, categories and suppliers up to date, and see low stock and expiring batches before they become a problem.' },
    { who: 'Owners and admins', text: 'See the value of the stock, control who can do what, and check the full history of every stock change.' },
  ],

  problems: [
    { problem: 'Stock in registers or Excel is often wrong.', answer: 'Every change is recorded, so the quantity on screen always matches the history.' },
    { problem: 'Goods expire on the shelf.', answer: 'You see what expires in 30, 60 or 90 days, and the earliest-expiring batch is always issued first.' },
    { problem: 'Items run out without warning.', answer: 'Each product has a reorder level, and the dashboard lists everything at or below it.' },
    { problem: 'Nobody knows who changed what.', answer: 'Every movement saves the user, batch, quantity and time.' },
  ],

  gettingStarted: [
    'Click "Try the demo" at the top of this page. The login page opens.',
    'Click a demo button (Admin, Manager or Staff). It fills in the email and password for you.',
    'Click "Log in". The dashboard opens, and the menu on the left takes you to every page.',
    'Click "Log out" when you are done to come back to this website.',
  ],

  guide: [
    {
      role: 'Warehouse staff',
      intro: 'Your daily work is receiving and issuing stock.',
      steps: [
        'Open "Stock In / Out" from the menu.',
        'Choose the product from the list, type its SKU, or click "Scan" and point the camera at its QR code.',
        'To receive goods: stay on the "Stock In" tab, enter the quantity, batch number and expiry date, then click "Receive stock".',
        'To send goods out: switch to "Stock Out", enter the quantity and click "Issue stock". The system picks the earliest-expiring batch for you.',
        'Check "Movement history" on the same page to confirm your entry.',
      ],
    },
    {
      role: 'Warehouse manager',
      intro: 'You keep the product list correct and watch stock levels.',
      steps: [
        'Open "Dashboard" to see stock value, low-stock items and batches close to expiry.',
        'Open "Products" and click "+ Add product". Fill in the SKU, name, category, supplier, unit, price, reorder level and rack location, then save.',
        'Use the search box, the category filter or "Low stock only" to find products. Click a product name to see its batches and QR code.',
        'Open "Batches & Expiry" and choose 30, 60 or 90 days to plan what to sell or return first.',
        'Open "Categories & Suppliers" to add or edit them.',
      ],
    },
    {
      role: 'Owner or admin',
      intro: 'You can do everything a manager can, plus control access.',
      steps: [
        'Open "Users" to see every account.',
        'Change a person’s role with the dropdown: staff, manager or admin.',
        'Delete an account when someone leaves.',
        'Delete products, categories or suppliers that are no longer needed. Only admins can delete.',
      ],
    },
    {
      role: 'Asking the assistant',
      intro: 'Any user can ask questions about the inventory in plain English.',
      steps: [
        'Open "Assistant" from the menu. You do not need any key or extra account.',
        'Click one of the example questions, or type your own, such as "What expires in the next 30 days?".',
        'Read the answer. It is based on the live stock at that moment.',
        'The assistant only reads data. It never changes your stock.',
      ],
    },
  ],

  steps: [
    { title: 'Receive', text: 'Record incoming goods against a batch number and expiry date. Scan the product code to pick the item.' },
    { title: 'Store and monitor', text: 'The dashboard shows stock value, low stock and batches close to expiry as they change.' },
    { title: 'Issue', text: 'Enter the quantity to send out. The earliest-expiring batch is used first and the movement is logged.' },
  ],

  stack: [
    ['Frontend', 'React, React Router, Vite, Recharts'],
    ['Backend', 'Node.js, Express, REST API'],
    ['Database', 'PostgreSQL with SQL transactions'],
    ['Security', 'JWT login, bcrypt, role checks'],
    ['Assistant', 'Built-in question engine, optional Claude AI'],
    ['Testing', 'Automated API tests'],
  ],

  about: [
    'StockFlow is a full-stack project that models how a real warehouse handles stock: goods arrive in batches, each batch has an expiry date, and the oldest stock should leave first.',
    'It was built to practise the parts of web development that business software depends on: a relational database design, secure login with roles, transactions that keep numbers correct, and a clear, responsive interface.',
    'Every stock change runs inside a database transaction, so the quantity on screen always matches the movement history.',
  ],

  developer: {
    name: 'Kunal Soni',
    role: 'Full Stack Developer (React, Node.js)',
    bio: 'Full stack developer from Vadodara who builds business web applications with React, Node.js, SQL and MongoDB. These three projects cover warehouse stock, shipment tracking and team task management. Looking for a trainee role where I can learn on real products.',
    email: 'ks6653740@gmail.com',
    github: 'https://github.com/kunalsoni20',
    linkedin: 'https://www.linkedin.com/in/kunalsoni05/',
    location: 'Vadodara, Gujarat, India',
  },
};
