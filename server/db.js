import { MongoClient } from 'mongodb';

export const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', {
  serverSelectionTimeoutMS: 5000
});
const db = client.db(process.env.MONGODB_DB || 'smart_ecommerce');
export const products = db.collection('products');
export const orders = db.collection('orders');
