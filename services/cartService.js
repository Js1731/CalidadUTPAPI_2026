const Cart = require('../models/cart');
const CartItem = require('../models/cartItem');
const Product = require('../models/product');

function fail(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

class CartService {

  static async createCart(userId) {
    return await Cart.create({ userId });
  }

  static async addItemToCart(cartId, productId, quantity) {
    const product = await Product.findByPk(productId);
    const cart = await Cart.findByPk(cartId)

    if (!cart) {
      throw fail("Cart doesn't exist", 404)
    }

    if (!product) {
      throw new Error('Product not found');
    }

    if (!Number.isInteger(quantity)) {
      throw new Error('Quantity must be a positive integer')
    }

    // Check if item already exists in cart
    const existingItem = await CartItem.findOne({
      where: { cartId, productId }
    });

    if (existingItem) {

      if (quantity <= 0) {
        throw new Error('Quantity must be a positive integer')
      }

      const newQuantity = existingItem.quantity + quantity;

      if (product.inventory < newQuantity) {
        throw new Error('Not enough inventory available');
      }
      existingItem.quantity = newQuantity;
      await existingItem.save();
      return existingItem;
    }


    if (quantity <= 0) {
      throw new Error('Quantity must be a positive integer')
    }

    if (product.inventory < quantity) {
      throw new Error('Not enough inventory available');
    }

    return await CartItem.create({ cartId, productId, quantity });
  }

  static async getCartItems(cartId) {
    if (isNaN(cartId)) {
      throw new Error('Cart ID should be a number');
    }

    const cart = await Cart.findByPk(cartId)
    if (!cart) {
      return null;
    }

    const items = await CartItem.findAll({
      where: { cartId },
      include: Product,
    });

    let subtotal = 0;
    let totalTax = 0;

    const itemsWithTotals = items.map(item => {
      const itemSubtotal = item.quantity * item.Product.price;
      const itemTax = itemSubtotal * item.Product.taxRate;

      subtotal += itemSubtotal;
      totalTax += itemTax;

      return {
        ...item.toJSON(),
        itemSubtotal,
        itemTax
      };
    });

    return {
      items: itemsWithTotals,
      summary: {
        subtotal,
        totalTax,
        total: subtotal + totalTax
      }
    };
  }

  static async updateCartItem(itemId, quantity) {
    const cartItem = await CartItem.findByPk(itemId, {
      include: Product
    });

    if (!cartItem) {
      throw new Error('Item not found');
    }

    if (cartItem.Product.inventory < quantity) {
      throw new Error('Not enough inventory available');
    }

    if (!Number.isInteger(quantity)) {
      throw new Error('Quantity must be a positive integer')
    }

    if (quantity <= 0) {
      throw new Error('Quantity must be a positive integer')
    }

    cartItem.quantity = quantity;
    await cartItem.save();
    return cartItem;
  }

  static async removeCartItem(itemId) {
    const cartItem = await CartItem.findByPk(itemId);
    if (!cartItem) {
      throw new Error('Item not found');
    }
    await cartItem.destroy();
  }
}

module.exports = CartService;
