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

describe('CartService - pruebas modelo con modificaciones', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createCart', () => {
    it("Crear un carrito nuevo en estado 'open' para un userId válido ('1') - Valida", async () => {
      const mockCart = { id: 1, userId: '1', status: 'open' };
      Cart.create.mockResolvedValue(mockCart);

      const result = await CartService.createCart('1');

      expect(Cart.create).toHaveBeenCalledWith({ userId: '1' });
      expect(result).toEqual(mockCart);
    });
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

    it('Lanzar error Product not found cuando productId (999) no existe en carrito existente (1) - Invalida', async () => {
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(null);

      await expect(CartService.addItemToCart(1, 999, 2)).rejects.toThrow('Product not found');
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

    it('Lanzar error Quantity must be a positive integer al agregar quantity (0) a un ítem existente en carrito - Invalida', async () => {
      const existing = { id: 1, cartId: 1, productId: 1, quantity: 2, save: jest.fn() };
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(mockProduct);
      CartItem.findOne.mockResolvedValue(existing);

      await expect(CartService.addItemToCart(1, 1, 0)).rejects.toThrow('Quantity must be a positive integer');
      expect(existing.save).not.toHaveBeenCalled();
    });

    it('Lanzar error Not enough inventory available cuando la suma en ítem existente (5 + 6 = 11) supera inventario (10) - Invalida', async () => {
      const existing = { id: 1, cartId: 1, productId: 1, quantity: 5, save: jest.fn() };
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(mockProduct);
      CartItem.findOne.mockResolvedValue(existing);

      await expect(CartService.addItemToCart(1, 1, 6)).rejects.toThrow('Not enough inventory available');
      expect(existing.save).not.toHaveBeenCalled();
    });

    it('Acumular cantidad en ítem existente cuando la suma (2 + 8 = 10) iguala el inventario máximo (10) - Limite', async () => {
      const existing = { id: 1, cartId: 1, productId: 1, quantity: 2, save: jest.fn().mockResolvedValue(true) };
      Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
      Product.findByPk.mockResolvedValue(mockProduct);
      CartItem.findOne.mockResolvedValue(existing);

      const result = await CartService.addItemToCart(1, 1, 8);

      expect(existing.quantity).toBe(10);
      expect(existing.save).toHaveBeenCalledTimes(1);
      expect(result).toBe(existing);
    });
  });

  describe('getCartItems', () => {
    it("Lanzar error Cart ID should be a number cuando cartId no es numérico ('abc') - Invalida", async () => {
      await expect(CartService.getCartItems('abc')).rejects.toThrow('Cart ID should be a number');
      expect(Cart.findByPk).not.toHaveBeenCalled();
    });

    it('Retornar null cuando cartId (999) no existe en getCartItems - Invalida', async () => {
      Cart.findByPk.mockResolvedValue(null);

      const result = await CartService.getCartItems(999);

      expect(Cart.findByPk).toHaveBeenCalledWith(999);
      expect(CartItem.findAll).not.toHaveBeenCalled();
      expect(result).toBeNull();
    });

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

    it('Lanzar error Item not found al actualizar un itemId inexistente (999) - Invalida', async () => {
      CartItem.findByPk.mockResolvedValue(null);

      await expect(CartService.updateCartItem(999, 2)).rejects.toThrow('Item not found');
    });

    it('Lanzar error Not enough inventory available al actualizar con quantity (11) mayor al inventario (10) - Invalida', async () => {
      const saveMock = jest.fn();
      CartItem.findByPk.mockResolvedValue({
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 2,
        Product: { id: 1, inventory: 10 },
        save: saveMock
      });

      await expect(CartService.updateCartItem(1, 11)).rejects.toThrow('Not enough inventory available');
      expect(saveMock).not.toHaveBeenCalled();
    });

    it('Lanzar error Quantity must be a positive integer al actualizar con quantity (0) sin guardar cambios - Invalida', async () => {
      const saveMock = jest.fn();
      CartItem.findByPk.mockResolvedValue({
        id: 1,
        cartId: 1,
        productId: 1,
        quantity: 2,
        Product: { id: 1, inventory: 10 },
        save: saveMock
      });

      await expect(CartService.updateCartItem(1, 0)).rejects.toThrow('Quantity must be a positive integer');
      expect(saveMock).not.toHaveBeenCalled();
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

  describe('removeCartItem', () => {
    it('Eliminar una línea existente del carrito (itemId: 1) - Valida', async () => {
      const destroyMock = jest.fn().mockResolvedValue(true);
      CartItem.findByPk.mockResolvedValue({ id: 1, destroy: destroyMock });

      await CartService.removeCartItem(1);

      expect(CartItem.findByPk).toHaveBeenCalledWith(1);
      expect(destroyMock).toHaveBeenCalledTimes(1);
    });

    it('Lanzar error Item not found al intentar eliminar un itemId inexistente (999) - Invalida', async () => {
      CartItem.findByPk.mockResolvedValue(null);

      await expect(CartService.removeCartItem(999)).rejects.toThrow('Item not found');
    });
  });
});
