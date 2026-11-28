const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');
const { initTestDb, closeTestDb } = require('../setup/testDb');
const productRouter = require('../../routes/products');
const Product = require('../../models/product');
const Category = require('../../models/category');

const app = express();
app.use(bodyParser.json());
app.use('/products', productRouter);

describe('Product Routes', () => {
  beforeAll(async () => {
    await initTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  beforeEach(async () => {
    await Product.destroy({ where: {} });
    await Category.destroy({ where: {} });
  });

  describe('POST /products', () => {
    it('Regresar código 400 al crear un producto con precio negativo (-10) y taxRate valido (0.19) - Invalida', async () => {
      const category = await Category.create({ id: 1, name: 'Electrónica' });

      const response = await request(app)
        .post('/products')
        .send({
          name: 'Mouse',
          description: 'Mouse óptico',
          price: -10,
          inventory: 5,
          taxRate: 0.19,
          categoryId: category.id
        });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Price must be zero or greater' });

      const productsInDb = await Product.findAll();
      expect(productsInDb).toHaveLength(0);
    });

    it('Regresar código 400 al crear un producto con un categoryId inexistente (999) - Invalida', async () => {
      const response = await request(app)
        .post('/products')
        .send({
          name: 'Teclado',
          description: 'Mecánico',
          price: 50,
          inventory: 10,
          taxRate: 0.19,
          categoryId: 999
        });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Category with id 999 does not exist' });

      const productsInDb = await Product.findAll();
      expect(productsInDb).toHaveLength(0);
    });
  });

  describe('GET /products/category/:categoryId', () => {
    it('Retornar con código 200 la lista de productos de una categoria existente sin parametros de paginacion ni orden - Valida', async () => {
      const category1 = await Category.create({ id: 1, name: 'Electrónica' });
      const category2 = await Category.create({ id: 2, name: 'Hogar' });

      await Product.bulkCreate([
        { name: 'Producto A', price: 30, inventory: 10, categoryId: category1.id },
        { name: 'Producto B', price: 10, inventory: 5, categoryId: category1.id },
        { name: 'Producto C', price: 25, inventory: 8, categoryId: category2.id }
      ]);

      const response = await request(app)
        .get(`/products/category/${category1.id}`)
        .expect(200);

      expect(response.body).toHaveLength(2);
      expect(response.body.every((p) => p.categoryId === category1.id)).toBe(true);
      expect(response.body[0]).toHaveProperty('Category');
    });

    it('Retornar con código 200 los productos de una categoria existente aplicando sort, limit y offset - Valida', async () => {
      const category1 = await Category.create({ id: 1, name: 'Electrónica' });

      await Product.bulkCreate([
        { name: 'Producto 30', price: 30, inventory: 10, categoryId: category1.id },
        { name: 'Producto 10', price: 10, inventory: 10, categoryId: category1.id },
        { name: 'Producto 20', price: 20, inventory: 10, categoryId: category1.id }
      ]);

      const response = await request(app)
        .get(`/products/category/${category1.id}?sort=price,ASC&limit=1&offset=1`)
        .expect(200);

      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toMatchObject({
        name: 'Producto 20',
        price: 20,
        categoryId: category1.id
      });
    });
  });

  describe('GET /products/categories', () => {
    it('Retornar con código 200 los productos de varias categorias existentes aplicando sort, limit y offset - Valida', async () => {
      const category1 = await Category.create({ id: 1, name: 'Electrónica' });
      const category2 = await Category.create({ id: 2, name: 'Accesorios' });

      await Product.bulkCreate([
        { name: 'Prod 10', price: 10, inventory: 5, categoryId: category1.id },
        { name: 'Prod 20', price: 20, inventory: 5, categoryId: category2.id },
        { name: 'Prod 30', price: 30, inventory: 5, categoryId: category1.id }
      ]);

      const response = await request(app)
        .get('/products/categories?categories=1,2&sort=price,DESC&limit=2&offset=1')
        .expect(200);

      expect(response.body).toHaveLength(2);
      expect(response.body[0].price).toBe(20);
      expect(response.body[1].price).toBe(10);
    });

    it('Retornar con código 200 todos los productos de varias categorias existentes sin usar sort, limit ni offset - Valida', async () => {
      const category1 = await Category.create({ id: 1, name: 'Electrónica' });
      const category2 = await Category.create({ id: 2, name: 'Accesorios' });
      const category3 = await Category.create({ id: 3, name: 'Ropa' });

      await Product.bulkCreate([
        { name: 'Prod 1', price: 10, inventory: 5, categoryId: category1.id },
        { name: 'Prod 2', price: 20, inventory: 5, categoryId: category2.id },
        { name: 'Prod 3', price: 30, inventory: 5, categoryId: category1.id },
        { name: 'Prod Excluido', price: 40, inventory: 5, categoryId: category3.id }
      ]);

      const response = await request(app)
        .get('/products/categories?categories=1,2')
        .expect(200);

      expect(response.body).toHaveLength(3);
      expect(response.body.every((p) => [1, 2].includes(p.categoryId))).toBe(true);
    });
  });
});
