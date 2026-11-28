jest.mock('../../models/cart', () => ({
  create: jest.fn(),
  findByPk: jest.fn()
}));

jest.mock('../../models/cartItem', () => ({
  findOne: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
  findByPk: jest.fn()
}));

jest.mock('../../models/product', () => ({
  findByPk: jest.fn()
}));

const CartService = require('../../services/cartService');
const Cart = require('../../models/cart');
const CartItem = require('../../models/cartItem');
const Product = require('../../models/product');

describe('CartService - Pruebas modelo sin modificaciones', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('addItemToCart', () => {
    const mockProduct = { id: 1, inventory: 10, price: 25 };

    it("Lanzar error 404 Cart doesn't exist cuando cartId (999) no existe - Invalida", async () => {
      Cart.findByPk.mockResolvedValue(null);
      Product.findByPk.mockResolvedValue(mockProduct);

      await expect(CartService.addItemToCart(999, 1, 2)).rejects.toMatchObject({
        message: "Cart doesn't exist",
        statusCode: 404
      });
      expect(CartItem.findOne).not.toHaveBeenCalled();
      expect(CartItem.create).not.toHaveBeenCalled();
    });

    it('Lanzar error Quantity must be a positive integer cuando quantity es decimal (1.5) - Invalida', async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(mockProduct);

      await expect(CartService.addItemToCart(1, 1, 1.5)).rejects.toThrow('Quantity must be a positive integer');
      expect(CartItem.findOne).not.toHaveBeenCalled();
      expect(CartItem.create).not.toHaveBeenCalled();
    });

    it("Lanzar error Quantity must be a positive integer cuando quantity es cadena ('2') - Invalida", async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(mockProduct);

      await expect(CartService.addItemToCart(1, 1, '2')).rejects.toThrow('Quantity must be a positive integer');
      expect(CartItem.findOne).not.toHaveBeenCalled();
      expect(CartItem.create).not.toHaveBeenCalled();
    });

    it('Agregar ítem nuevo con la cantidad mínima válida (quantity: 1) cuando el inventario es 1 - Limite', async () => {
      const singleStockProduct = { id: 1, inventory: 1, price: 25 };
      const createdItem = { id: 10, cartId: 1, productId: 1, quantity: 1 };
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(singleStockProduct);
      CartItem.findOne.mockResolvedValue(null);
      CartItem.create.mockResolvedValue(createdItem);

      const result = await CartService.addItemToCart(1, 1, 1);

      expect(CartItem.create).toHaveBeenCalledWith({ cartId: 1, productId: 1, quantity: 1 });
      expect(result).toEqual(createdItem);
    });

    it('Lanzar error Not enough inventory available al agregar quantity (1) cuando el inventario es 0 - Limite', async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue({ id: 1, inventory: 0, price: 25 });
      CartItem.findOne.mockResolvedValue(null);

      await expect(CartService.addItemToCart(1, 1, 1)).rejects.toThrow('Not enough inventory available');
      expect(CartItem.create).not.toHaveBeenCalled();
    });

    it("Permitir agregar ítem (quantity: 2) aun cuando el carrito (id: 1) está en estado 'checked_out' según regla de negocio - Valida", async () => {
      const createdItem = { id: 11, cartId: 1, productId: 1, quantity: 2 };
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'checked_out' });
      Product.findByPk.mockResolvedValue(mockProduct);
      CartItem.findOne.mockResolvedValue(null);
      CartItem.create.mockResolvedValue(createdItem);

      const result = await CartService.addItemToCart(1, 1, 2);

      expect(CartItem.create).toHaveBeenCalledWith({ cartId: 1, productId: 1, quantity: 2 });
      expect(result).toEqual(createdItem);
    });
  });

  describe('getCartItems', () => {
    it('Retornar lista vacía y resumen en cero (subtotal: 0, totalTax: 0, total: 0) para carrito sin ítems (cartId: 1) - Limite', async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      CartItem.findAll.mockResolvedValue([]);

      const result = await CartService.getCartItems(1);

      expect(result).toEqual({
        items: [],
        summary: {
          subtotal: 0,
          totalTax: 0,
          total: 0
        }
      });
    });

    it('Calcular totales con múltiples ítems (subtotal: 40 < 50) usando precio y taxRate vigentes sin aplicar envío ni cupón - Valida', async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      CartItem.findAll.mockResolvedValue([
        {
          id: 1,
          productId: 1,
          quantity: 2,
          Product: { id: 1, name: 'Mouse', price: 10, taxRate: 0.1 },
          toJSON: () => ({ id: 1, productId: 1, quantity: 2 })
        },
        {
          id: 2,
          productId: 2,
          quantity: 1,
          Product: { id: 2, name: 'Cable', price: 20, taxRate: 0 },
          toJSON: () => ({ id: 2, productId: 2, quantity: 1 })
        }
      ]);

      const result = await CartService.getCartItems(1);

      expect(result.items).toEqual([
        { id: 1, productId: 1, quantity: 2, itemSubtotal: 20, itemTax: 2 },
        { id: 2, productId: 2, quantity: 1, itemSubtotal: 20, itemTax: 0 }
      ]);
      expect(result.summary).toEqual({
        subtotal: 40,
        totalTax: 2,
        total: 42
      });
    });

    it("Calcular totales con precio vigente aun cuando el carrito (id: 1) está en estado 'checked_out' - Valida", async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'checked_out' });
      CartItem.findAll.mockResolvedValue([
        {
          id: 1,
          productId: 1,
          quantity: 1,
          Product: { id: 1, name: 'Teclado', price: 80, taxRate: 0.15 },
          toJSON: () => ({ id: 1, productId: 1, quantity: 1 })
        }
      ]);

      const result = await CartService.getCartItems(1);

      expect(result.summary).toEqual({
        subtotal: 80,
        totalTax: 12,
        total: 92
      });
    });
  });

  describe('updateCartItem', () => {
    it('Actualizar una línea del carrito al límite inferior válido (quantity: 1) con inventario 10 - Limite', async () => {
      const saveMock = jest.fn().mockResolvedValue(true);
      const mockItem = {
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 5,
        Product: { id: 1, inventory: 10 },
        save: saveMock
      };
      CartItem.findByPk.mockResolvedValue(mockItem);

      const result = await CartService.updateCartItem(1, 1);

      expect(CartItem.findByPk).toHaveBeenCalledWith(1, { include: Product });
      expect(result.quantity).toBe(1);
      expect(saveMock).toHaveBeenCalledTimes(1);
    });

    it('Lanzar error Quantity must be a positive integer al actualizar con quantity decimal (2.5) sin guardar cambios - Invalida', async () => {
      const saveMock = jest.fn();
      CartItem.findByPk.mockResolvedValue({
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 2,
        Product: { id: 1, inventory: 10 },
        save: saveMock
      });

      await expect(CartService.updateCartItem(1, 2.5)).rejects.toThrow('Quantity must be a positive integer');
      expect(saveMock).not.toHaveBeenCalled();
    });
  });
});
