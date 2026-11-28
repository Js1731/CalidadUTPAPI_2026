jest.mock('../../models/product', () => ({
  findAll: jest.fn(),
  findByPk: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  destroy: jest.fn(),
  belongsTo: jest.fn()
}));

jest.mock('../../models/category', () => ({
  findAll: jest.fn(),
  findByPk: jest.fn(),
  create: jest.fn()
}));

const ProductService = require('../../services/productService');
const Product = require('../../models/product');
const Category = require('../../models/category');

describe('ProductService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getAllProducts', () => {
    it('Retornar el listado completo de productos registrados en el catalogo - Valida', async () => {
      const mockProducts = [{ id: 1, name: 'Laptop', price: 500 }];
      Product.findAll.mockResolvedValue(mockProducts);

      const result = await ProductService.getAllProducts();

      expect(Product.findAll).toHaveBeenCalledTimes(1);
      expect(result).toEqual(mockProducts);
    });
  });

  describe('getProductById', () => {
    it('Retornar el producto solicitado cuando el id (1) existe en el catalogo - Valida', async () => {
      const mockProduct = { id: 1, name: 'Laptop', price: 500 };
      Product.findByPk.mockResolvedValue(mockProduct);

      const result = await ProductService.getProductById(1);

      expect(Product.findByPk).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockProduct);
    });
  });

  describe('createProduct', () => {
    it('Crear un producto nuevo con precio (50) y categoryId existente (1) - Valida', async () => {
      const input = { name: 'Teclado', price: 50, categoryId: 1 };
      Category.findByPk.mockResolvedValue({ id: 1, name: 'Electrónica' });
      Product.create.mockResolvedValue({ id: 10, ...input });

      const result = await ProductService.createProduct(input);

      expect(Category.findByPk).toHaveBeenCalledWith(1);
      expect(Product.create).toHaveBeenCalledWith(input);
      expect(result).toEqual({ id: 10, ...input });
    });

    it('Regresar código 400 al crear un producto con un categoryId inexistente (999) - Invalida', async () => {
      Category.findByPk.mockResolvedValue(null);

      await expect(
        ProductService.createProduct({ name: 'Teclado', price: 50, categoryId: 999 })
      ).rejects.toThrow('Category with id 999 does not exist');

      expect(Product.create).not.toHaveBeenCalled();
    });
  });

  describe('getProductsByCategory', () => {
    it('Retornar con código 200 la lista de productos de una categoria existente sin parametros de paginacion ni orden - Valida', async () => {
      const mockProducts = [{ id: 1, name: 'Producto A', categoryId: 1 }];
      Product.findAll.mockResolvedValue(mockProducts);

      const result = await ProductService.getProductsByCategory(1);

      expect(Product.findAll).toHaveBeenCalledWith({
        where: { categoryId: 1 },
        include: Category
      });
      expect(result).toEqual(mockProducts);
    });

    it('Retornar con código 200 los productos de una categoria existente aplicando sort, limit y offset - Valida', async () => {
      const mockProducts = [{ id: 2, name: 'Producto 20', price: 20, categoryId: 1 }];
      Product.findAll.mockResolvedValue(mockProducts);

      const result = await ProductService.getProductsByCategory(1, {
        sort: 'price,ASC',
        limit: '1',
        offset: '1'
      });

      expect(Product.findAll).toHaveBeenCalledWith({
        where: { categoryId: 1 },
        include: Category,
        order: [['price', 'ASC']],
        limit: 1,
        offset: 1
      });
      expect(result).toEqual(mockProducts);
    });
  });

  describe('getProductsByCategories', () => {
    it('Retornar con código 200 todos los productos de varias categorias existentes sin usar sort, limit ni offset - Valida', async () => {
      const mockProducts = [
        { id: 1, categoryId: 1 },
        { id: 2, categoryId: 2 }
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      const result = await ProductService.getProductsByCategories('1,2');

      expect(Product.findAll).toHaveBeenCalledTimes(1);
      expect(result).toEqual(mockProducts);
    });

    it('Retornar con código 200 los productos de varias categorias existentes aplicando sort, limit y offset - Valida', async () => {
      const mockProducts = [{ id: 2, price: 20, categoryId: 2 }];
      Product.findAll.mockResolvedValue(mockProducts);

      const result = await ProductService.getProductsByCategories('1,2', {
        sort: 'price,DESC',
        limit: '2',
        offset: '1'
      });

      expect(Product.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          include: Category,
          order: [['price', 'DESC']],
          limit: 2,
          offset: 1
        })
      );
      expect(result).toEqual(mockProducts);
    });
  });

  describe('updateProduct', () => {
    it('Lanzar error Category with id 999 does not exist al actualizar un producto con una categoria inexistente - Invalida', async () => {
      Category.findByPk.mockResolvedValue(null);

      await expect(
        ProductService.updateProduct(1, { name: 'Monitor Pro', categoryId: 999 })
      ).rejects.toThrow('Category with id 999 does not exist');

      expect(Category.findByPk).toHaveBeenCalledWith(999);
      expect(Product.update).not.toHaveBeenCalled();
    });

    it('Actualizar exitosamente un producto cuando se envia un categoryId existente (2) - Valida', async () => {
      Category.findByPk.mockResolvedValue({ id: 2, name: 'Accesorios' });
      Product.update.mockResolvedValue([1]);

      const result = await ProductService.updateProduct(1, {
        name: 'Monitor Gamer',
        price: 120,
        categoryId: 2
      });

      expect(Category.findByPk).toHaveBeenCalledWith(2);
      expect(Product.update).toHaveBeenCalledWith(
        { name: 'Monitor Gamer', price: 120, categoryId: 2 },
        { where: { id: 1 } }
      );
      expect(result).toEqual([1]);
    });
  });

  describe('deleteProduct', () => {
    it('Eliminar un producto existente por su id (1) y retornar 1 fila afectada - Valida', async () => {
      Product.destroy.mockResolvedValue(1);

      const result = await ProductService.deleteProduct(1);

      expect(Product.destroy).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result).toBe(1);
    });
  });
});
