const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');
const { initTestDb, closeTestDb } = require('../setup/testDb');
const cartRouter = require('../../routes/cart');
const Cart = require('../../models/cart');
const CartItem = require('../../models/cartItem');
const Product = require('../../models/product');
const Category = require('../../models/category');
const Order = require('../../models/order');
const OrderLine = require('../../models/orderLine');

const app = express();
app.use(bodyParser.json());
app.use('/cart', cartRouter);

describe('Cart Routes', () => {
  beforeAll(async () => {
    await initTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  beforeEach(async () => {
    await OrderLine.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await CartItem.destroy({ where: {} });
    await Cart.destroy({ where: {} });
    await Product.destroy({ where: {} });
    await Category.destroy({ where: {} });
  });

  describe('POST /cart/:userId', () => {
    it('Crear carrito nuevo con código 201 para un userId válido - Valida', async () => {
      const response = await request(app)
        .post('/cart/1')
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('userId', '1');
      expect(response.body).toHaveProperty('status', 'open');
    });
  });

  describe('POST /cart/:cartId/items', () => {
    it("Regresar código 400 cuando quantity sea un numero no entero ('uno') - Invalida", async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });

      const response = await request(app)
        .post(`/cart/${cart.id}/items`)
        .send({ productId: product.id, quantity: 'uno' });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Quantity must be a positive integer' });

      const itemsInDb = await CartItem.findAll({ where: { cartId: cart.id } });
      expect(itemsInDb).toHaveLength(0);
    });

    it('Regresar código 400 con Product not found al agregar un productId inexistente (999) al carrito - Invalida', async () => {
      const cart = await Cart.create({ id: 1, userId: '1' });

      const response = await request(app)
        .post(`/cart/${cart.id}/items`)
        .send({ productId: 999, quantity: 2 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Product not found' });

      const itemsInDb = await CartItem.findAll({ where: { cartId: cart.id } });
      expect(itemsInDb).toHaveLength(0);
    });

    it('Rechazar con error al intentar agregar un producto valido a un cartId inexistente (999) - Invalida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });

      const response = await request(app)
        .post('/cart/999/items')
        .send({ productId: product.id, quantity: 2 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Cart doesn't exist" });

      const itemsInDb = await CartItem.findAll({ where: { cartId: 999 } });
      expect(itemsInDb).toHaveLength(0);
    });

    it('Regresar código 400 con Not enough inventory available cuando la suma acumulada en el carrito (2 + 50 = 52) supera el inventario (10) - Invalida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .post(`/cart/${cart.id}/items`)
        .send({ productId: product.id, quantity: 50 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Not enough inventory available' });

      const itemInDb = await CartItem.findByPk(1);
      expect(itemInDb.quantity).toBe(2);
    });

    it('Regresar código 400 cuando se agrega quantity igual a 0 a un producto que no está en el carrito - Limite / Invalida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });

      const response = await request(app)
        .post(`/cart/${cart.id}/items`)
        .send({ productId: product.id, quantity: 0 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Quantity must be a positive integer' });

      const itemsInDb = await CartItem.findAll({ where: { cartId: cart.id } });
      expect(itemsInDb).toHaveLength(0);
    });

    it('Acumular con código 201 cuando la suma de quantity en el carrito (2 + 8 = 10) es exactamente igual al inventario maximo (10) - Limite', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .post(`/cart/${cart.id}/items`)
        .send({ productId: product.id, quantity: 8 });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 10
      });

      const itemInDb = await CartItem.findByPk(1);
      expect(itemInDb.quantity).toBe(10);
    });
  });

  describe('PUT /cart/:cartId/items/:itemId', () => {
    it('Regresar código 400 al actualizar una linea del carrito con quantity negativa (-2) - Invalida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      const item = await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .put(`/cart/${cart.id}/items/${item.id}`)
        .send({ quantity: -2 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Quantity must be a positive integer' });

      const itemInDb = await CartItem.findByPk(item.id);
      expect(itemInDb.quantity).toBe(2);
    });

    it('Actualizar con código 200 una linea del carrito cuando quantity es igual al inventario maximo (10) - Limite', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      const item = await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .put(`/cart/${cart.id}/items/${item.id}`)
        .send({ quantity: 10 });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 10
      });

      const itemInDb = await CartItem.findByPk(item.id);
      expect(itemInDb.quantity).toBe(10);
    });

    it('Regresar código 400 con Not enough inventory available al actualizar una linea del carrito con quantity (15) mayor al inventario (10) - Invalida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      const item = await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .put(`/cart/${cart.id}/items/${item.id}`)
        .send({ quantity: 15 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Not enough inventory available' });

      const itemInDb = await CartItem.findByPk(item.id);
      expect(itemInDb.quantity).toBe(2);
    });

    it('Regresar código 400 con Item not found al intentar actualizar un itemId inexistente (999) en un carrito existente - Invalida', async () => {
      const cart = await Cart.create({ id: 1, userId: '1' });

      const response = await request(app)
        .put(`/cart/${cart.id}/items/999`)
        .send({ quantity: 3 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Item not found' });

      const itemsInDb = await CartItem.findAll({ where: { cartId: cart.id } });
      expect(itemsInDb).toHaveLength(0);
    });
  });

  describe('DELETE /cart/:cartId/items/:itemId', () => {
    it('Regresar código 400 al intentar eliminar un itemId inexistente (999) de un carrito existente - Invalida', async () => {
      const cart = await Cart.create({ id: 1, userId: '1' });

      const response = await request(app)
        .delete(`/cart/${cart.id}/items/999`);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Item not found' });

      const itemsInDb = await CartItem.findAll({ where: { cartId: cart.id } });
      expect(itemsInDb).toHaveLength(0);
    });

    it('Eliminar con código 204 una linea existente (itemId: 1) de un carrito existente - Valida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 20,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      const item = await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .delete(`/cart/${cart.id}/items/${item.id}`);

      expect(response.status).toBe(204);

      const deletedItem = await CartItem.findByPk(item.id);
      expect(deletedItem).toBeNull();
    });
  });

  describe('POST /cart/:cartId/checkout', () => {
    it('Procesar checkout exitoso con código 201 aplicando cupon fixed (10) y cobrando envio (5) cuando la base (30) es menor a 50 - Valida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product1 = await Product.create({
        id: 1,
        name: 'Producto 1',
        price: 10,
        inventory: 10,
        taxRate: 0.10,
        categoryId: category.id
      });
      const product2 = await Product.create({
        id: 2,
        name: 'Producto 2',
        price: 10,
        inventory: 10,
        taxRate: 0.10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1', status: 'active' });
      await CartItem.create({ cartId: cart.id, productId: product1.id, quantity: 2 });
      await CartItem.create({ cartId: cart.id, productId: product2.id, quantity: 2 });

      const response = await request(app)
        .post(`/cart/${cart.id}/checkout`)
        .send({ coupon: { type: 'fixed', value: 10 } });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        cartId: 1,
        subtotal: 40,
        discount: 10,
        taxable: 30,
        tax: 3,
        shipping: 5,
        total: 38,
        coupon: { type: 'fixed', value: 10 }
      });

      const updatedCart = await Cart.findByPk(cart.id);
      expect(updatedCart.status).toBe('checked_out');

      const updatedProd1 = await Product.findByPk(product1.id);
      const updatedProd2 = await Product.findByPk(product2.id);
      expect(updatedProd1.inventory).toBe(8);
      expect(updatedProd2.inventory).toBe(8);
    });

    it('Procesar checkout exitoso con código 201 aplicando cupon percent (0.20 con minSubtotal 100) y envio gratis (0) cuando la base (96) supera 50 - Valida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product1 = await Product.create({
        id: 1,
        name: 'Producto 1',
        price: 30,
        inventory: 10,
        taxRate: 0.10,
        categoryId: category.id
      });
      const product2 = await Product.create({
        id: 2,
        name: 'Producto 2',
        price: 30,
        inventory: 10,
        taxRate: 0.10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1', status: 'active' });
      await CartItem.create({ cartId: cart.id, productId: product1.id, quantity: 2 });
      await CartItem.create({ cartId: cart.id, productId: product2.id, quantity: 2 });

      const response = await request(app)
        .post(`/cart/${cart.id}/checkout`)
        .send({ coupon: { type: 'percent', value: 0.20, minSubtotal: 100 } });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        cartId: 1,
        subtotal: 120,
        discount: 24,
        taxable: 96,
        tax: 9.6,
        shipping: 0,
        total: 105.6,
        coupon: { type: 'percent', value: 0.2, minSubtotal: 100 }
      });

      const updatedCart = await Cart.findByPk(cart.id);
      expect(updatedCart.status).toBe('checked_out');

      const updatedProd1 = await Product.findByPk(product1.id);
      const updatedProd2 = await Product.findByPk(product2.id);
      expect(updatedProd1.inventory).toBe(8);
      expect(updatedProd2.inventory).toBe(8);
    });
  });

  describe('GET /cart/:cartId/items', () => {
    it("Regresar código 404 con Cart doesn't exist al consultar los items de un cartId inexistente (999) - Invalida", async () => {
      const response = await request(app)
        .get('/cart/999/items')
        .expect(404);

      expect(response.body).toEqual({ error: "Cart doesn't exist" });

      const cartInDb = await Cart.findByPk(999);
      expect(cartInDb).toBeNull();
    });

    it("Regresar código 400 con Cart ID should be a number al consultar los items con un cartId no numerico ('nonidad123') sin alterar carritos existentes - Invalida", async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 25,
        inventory: 10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .get('/cart/nonidad123/items')
        .expect(400);

      expect(response.body).toEqual({ error: 'Cart ID should be a number' });
      expect(response.body).not.toHaveProperty('items');
      expect(response.body).not.toHaveProperty('summary');

      const itemsInDb = await CartItem.findAll({ where: { cartId: cart.id } });
      expect(itemsInDb).toHaveLength(1);
      expect(itemsInDb[0].quantity).toBe(2);
    });

    it('Retornar con código 200 los items y totales vigentes (subtotal 50, totalTax 5, total 55) cuando el carrito (id: 1) existe - Valida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });
      const product = await Product.create({
        id: 1,
        name: 'Producto Test',
        price: 25,
        inventory: 10,
        taxRate: 0.10,
        categoryId: category.id
      });
      const cart = await Cart.create({ id: 1, userId: '1' });
      await CartItem.create({ id: 1, cartId: cart.id, productId: product.id, quantity: 2 });

      const response = await request(app)
        .get(`/cart/${cart.id}/items`)
        .expect(200);

      expect(response.body.summary).toEqual({
        subtotal: 50,
        totalTax: 5,
        total: 55
      });
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0]).toMatchObject({
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 2,
        itemSubtotal: 50,
        itemTax: 5
      });
    });
  });
});
