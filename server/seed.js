import { client, products } from './db.js';

const items = [
  ['wave-headphones', 'Wave Headphones', 'Audio', 249900, 'Over-ear wireless headphones with cushioned ear pads for everyday listening.', '🎧'],
  ['type-keyboard', 'Type Mechanical Keyboard', 'Desk', 329900, 'A compact mechanical keyboard built for a tidy desk and tactile typing.', '⌨️'],
  ['pocket-speaker', 'Pocket Speaker', 'Audio', 179900, 'A portable Bluetooth speaker sized for a desk or a day out.', '🔊'],
  ['glide-mouse', 'Glide Wireless Mouse', 'Desk', 119900, 'A wireless mouse for everyday navigation and a cable-free workspace.', '🖱️'],
  ['snap-webcam', 'Snap Webcam', 'Accessories', 219900, 'A USB webcam for video calls, online classes and your home office.', '📷'],
  ['link-hub', 'Link USB-C Hub', 'Accessories', 149900, 'A compact USB-C hub for connecting accessories at your desk or on the go.', '🔌']
];

try {
  for (const [slug, name, category, price, description, icon] of items) {
    await products.updateOne({ _id: slug }, {
      $setOnInsert: { name, category, price, description, icon, image: '', createdAt: new Date() }
    }, { upsert: true });
  }
  console.log('Sample catalog is ready.');
} finally {
  await client.close();
}
