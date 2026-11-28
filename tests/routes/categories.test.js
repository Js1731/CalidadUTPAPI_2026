const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');
const { initTestDb, closeTestDb } = require('../setup/testDb');
const categoryRouter = require('../../routes/categories');
const Category = require('../../models/category');

const app = express();
app.use(bodyParser.json());
app.use('/api/categories', categoryRouter);

describe('Category Routes', () => {
  beforeAll(async () => {
    await initTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  beforeEach(async () => {
    await Category.destroy({ where: {} });
  });

  describe('POST /api/categories', () => {
    it("Crear categoria nueva ('Electronics') con código 201 y guardarla en base de datos - Valida", async () => {
      const categoryData = {
        name: 'Electronics'
      };

      const response = await request(app)
        .post('/api/categories')
        .send(categoryData)
        .expect(201);

      expect(response.body).toHaveProperty('name', 'Electronics');
      expect(response.body).toHaveProperty('id');

      const categoryInDb = await Category.findByPk(response.body.id);
      expect(categoryInDb).not.toBeNull();
      expect(categoryInDb.name).toBe('Electronics');
    });
  });

  describe('GET /api/categories', () => {
    it('Retornar con código 200 el listado de todas las categorias registradas (3 categorias) - Valida', async () => {
      await Category.bulkCreate([
        { name: 'Electronics' },
        { name: 'Books' },
        { name: 'Clothing' }
      ]);

      const response = await request(app)
        .get('/api/categories')
        .expect(200);

      expect(response.body).toHaveLength(3);
      expect(response.body.map((c) => c.name)).toEqual(['Electronics', 'Books', 'Clothing']);
    });
  });
});