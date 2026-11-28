const { sequelize } = require('../../models/');
const Cart = require('../../models/cart');
const CartItem = require('../../models/cartItem');
const Product = require('../../models/product');
const Category = require('../../models/category');
const Order = require('../../models/order');
const OrderLine = require('../../models/orderLine');



// Initialize models with test database
const initTestDb = async () => {
  // Sync database
  await sequelize.sync({ force: true });
};

// Clean up database
const closeTestDb = async () => {
  await sequelize.close();
};

module.exports = {
  sequelize,
  initTestDb,
  closeTestDb
};