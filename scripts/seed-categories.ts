import { adminConnection, optional } from './appwrite-admin.ts';

const names = [
  'Carpenter', 'Plumber', 'Electrician', 'Painter', 'Shopkeeper', 'Tailor', 'Barber', 'Mechanic',
  'Mobile Repair', 'Welder', 'Mason', 'AC Repair', 'CCTV Installation', 'Laundry', 'Milk Vendor',
  'Vegetable Seller', 'Tea Stall', 'Photographer', 'Florist', 'Tiffin Service', 'Home Cleaning',
  'Beauty and Salon', 'Appliance Repair', 'Grocery', 'Food Delivery', 'Bakery', 'Pest Control',
  'Computer Repair', 'Home Renovation', 'Moving Services', 'Gardening', 'Vehicle Repair',
  'Local Delivery', 'Fitness Services', 'Pet Care', 'Tutoring',
];

if (!process.argv.includes('--apply')) {
  console.log(`Plan: seed ${names.length} marketplace categories with --apply.`);
} else {
  const { db, databaseId } = adminConnection();
  for (const name of names) {
    const rowId = name.toLowerCase().replaceAll(' ', '-');
    const row = { databaseId, tableId: 'categories', rowId };
    if (!await optional(() => db.getRow(row))) await db.createRow({ ...row, data: { name }, permissions: [] });
  }
  console.log(`Checked ${names.length} category records.`);
}
