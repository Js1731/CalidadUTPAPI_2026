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

describe('CartService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Pruebas usuario', () => {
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
      const mockProduct = { id: 1, inventory: 10, price: 100 };
      const mockCartItem = { id: 1, cartId: 1, productId: 1, quantity: 2 };


      it('Agregar ítem nuevo al carrito cuando el producto (id: 1) existe y quantity (2) no supera el inventario (10) - Valida', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(null);
        CartItem.create.mockResolvedValue(mockCartItem);

        const result = await CartService.addItemToCart(1, 1, 2);

        expect(CartItem.findOne).toHaveBeenCalledWith({ where: { cartId: 1, productId: 1 } })
        expect(Product.findByPk).toHaveBeenCalledWith(1);
        expect(CartItem.create).toHaveBeenCalledWith({ cartId: 1, productId: 1, quantity: 2 });
        expect(result).toEqual(mockCartItem);
      });

      it('Agregar ítem nuevo al carrito cuando el producto (id: 1) existe y quantity sea el maximo de inventario (10) - Limite', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(null);
        CartItem.create.mockResolvedValue(mockCartItem);

        const result = await CartService.addItemToCart(1, 1, 10);

        expect(CartItem.findOne).toHaveBeenCalledWith({ where: { cartId: 1, productId: 1 } })
        expect(Product.findByPk).toHaveBeenCalledWith(1);
        expect(CartItem.create).toHaveBeenCalledWith({ cartId: 1, productId: 1, quantity: 10 });
        expect(result).toEqual(mockCartItem);
      });


      it('Lanzar error cuando se agrega ítem nuevo al carrito cuando el producto (id: 1) existe y quantity (99) - Invalido', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(null);
        CartItem.create.mockResolvedValue(mockCartItem);

        await expect(CartService.addItemToCart(1, 1, 99)).rejects.toThrow('Not enough inventory available');
      });

      it('Lanzar error cuando se agrega ítem existente al carrito cuando el producto (id: 1) existe y quantity -1 - Inalida', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(mockCartItem);

        await expect(CartService.addItemToCart(1, 1, -1)).rejects.toThrow('Quantity must be a positive integer');

      });

      it('Lanzar error cuando se agrega ítem existente al carrito cuando el producto (id: 1) existe y quantity 0 - Inalida', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(mockCartItem);

        await expect(CartService.addItemToCart(1, 1, 0)).rejects.toThrow('Quantity must be a positive integer');

      });

      it('Lanzar error cuando se agrega ítem nuevo al carrito cuando el producto (id: 1) existe y quantity -1 - Inalida', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(null);
        CartItem.create.mockResolvedValue(mockCartItem);

        await expect(CartService.addItemToCart(1, 1, -1)).rejects.toThrow('Quantity must be a positive integer');

      });

      it('Lanzar error cuando se agrega ítem nuevo al carrito cuando el producto (id: 1) existe y quantity 0 - Inalida', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1', status: 'open' });
        Product.findByPk.mockResolvedValue(mockProduct);
        CartItem.findOne.mockResolvedValue(null);
        CartItem.create.mockResolvedValue(mockCartItem);

        await expect(CartService.addItemToCart(1, 1, 0)).rejects.toThrow('Quantity must be a positive integer');

      });

      it('Acumular cantidad cuando el producto ya está en el carrito y la suma (2 + 8 = 10) es igual al inventario maximo (10) - Limite', async () => {
        Product.findByPk.mockResolvedValue(mockProduct);
        const existing = { id: 1, cartId: 1, productId: 1, quantity: 2, save: jest.fn().mockResolvedValue(true) };
        CartItem.findOne.mockResolvedValue(existing);

        const result = await CartService.addItemToCart(1, 1, 8);

        expect(existing.quantity).toBe(10);
        expect(existing.save).toHaveBeenCalledTimes(1);
        expect(result).toBe(existing);
      });


      it('Regresar código 400 con Product not found al agregar un productId inexistente (999) al carrito - Invalida', async () => {
        Product.findByPk.mockResolvedValue(null);

        await expect(CartService.addItemToCart(1, 999, 2)).rejects.toThrow('Product not found');

        expect(CartItem.create).not.toHaveBeenCalled();
      });

      it('Regresar código 400 con Not enough inventory available cuando la suma acumulada en el carrito (20 + 50 = 70) supera el inventario (60) - Invalida', async () => {
        Product.findByPk.mockResolvedValue({ id: 1, inventory: 60, price: 20 });
        const existing = { id: 1, cartId: 1, productId: 1, quantity: 20, save: jest.fn() };
        CartItem.findOne.mockResolvedValue(existing);

        await expect(CartService.addItemToCart(1, 1, 50)).rejects.toThrow('Not enough inventory available');

        expect(existing.save).not.toHaveBeenCalled();
      });
    });

    describe('getCartItems', () => {
      it('Calcular y retornar los items con subtotal (100), totalTax (10) y total (110) para un cartId existente (1) - Valida', async () => {
        Cart.findByPk.mockResolvedValue({ id: 1, userId: '1' });
        CartItem.findAll.mockResolvedValue([
          {
            id: 1,
            productId: 1,
            quantity: 2,
            Product: { id: 1, name: 'Monitor', price: 50, taxRate: 0.1, description: 'HD', categoryId: 1 },
            toJSON: () => ({ id: 1, productId: 1, quantity: 2 })
          }
        ]);

        const result = await CartService.getCartItems(1);

        expect(CartItem.findAll).toHaveBeenCalledWith({ where: { cartId: 1 }, include: Product })
        expect(result.summary.subtotal).toBe(100);
        expect(result.summary.totalTax).toBe(10);
        expect(result.summary.total).toBe(110);
        expect(result.items).toHaveLength(1);
      });

      it("Lanzar error Cart ID should be a number cuando cartId no es numerico ('nonidad123') - Invalida", async () => {
        await expect(CartService.getCartItems('nonidad123')).rejects.toThrow('Cart ID should be a number');
        expect(Cart.findByPk).not.toHaveBeenCalled();
      });

      it('Retornar null cuando se consulta un cartId inexistente (999) - Invalida', async () => {
        Cart.findByPk.mockResolvedValue(null);

        const result = await CartService.getCartItems(999);

        expect(Cart.findByPk).toHaveBeenCalledWith(999);
        expect(result).toBeNull();
      });
    });

    describe('updateCartItem', () => {
      it('Actualizar con código 200 una linea del carrito cuando quantity es igual al inventario maximo (10) - Limite', async () => {
        const saveMock = jest.fn().mockResolvedValue(true);
        const mockItem = {
          id: 1,
          cartId: 1,
          productId: 1,
          quantity: 2,
          Product: { id: 1, inventory: 10 },
          save: saveMock
        };
        CartItem.findByPk.mockResolvedValue(mockItem);

        const result = await CartService.updateCartItem(1, 10);

        expect(result.quantity).toBe(10);
        expect(saveMock).toHaveBeenCalledTimes(1);
      });


      it('Lanzar error cuando se actualiza el producto 1 del cart 1 con quantity igual a "uno" - Limite', async () => {
        const saveMock = jest.fn().mockResolvedValue(true);
        const mockItem = {
          id: 1,
          cartId: 1,
          productId: 1,
          quantity: 'uno',
          Product: { id: 1, inventory: 10 },
          save: saveMock
        };
        CartItem.findByPk.mockResolvedValue(mockItem);

        await expect(CartService.updateCartItem(1, 'uno')).rejects.toThrow('Quantity must be a positive integer');
      });

      it('Lanzar error cuando se actualiza el producto 1 del cart 1 con quantity igual a 0 - Error', async () => {
        const saveMock = jest.fn().mockResolvedValue(true);
        const mockItem = {
          id: 1,
          cartId: 1,
          productId: 1,
          quantity: 0,
          Product: { id: 1, inventory: 10 },
          save: saveMock
        };
        CartItem.findByPk.mockResolvedValue(mockItem);

        await expect(CartService.updateCartItem(1, 0)).rejects.toThrow('Quantity must be a positive integer');
      });

      it('Lanzar error cuando se actualiza el producto 1 del cart 1 con quantity igual a -1 - Error', async () => {
        const saveMock = jest.fn().mockResolvedValue(true);
        const mockItem = {
          id: 1,
          cartId: 1,
          productId: 1,
          quantity: -1,
          Product: { id: 1, inventory: 10 },
          save: saveMock
        };
        CartItem.findByPk.mockResolvedValue(mockItem);

        await expect(CartService.updateCartItem(1, -1)).rejects.toThrow('Quantity must be a positive integer');
      });




      it('Regresar código 400 con Not enough inventory available al actualizar una linea del carrito con quantity (15) mayor al inventario (10) - Invalida', async () => {
        const saveMock = jest.fn();
        CartItem.findByPk.mockResolvedValue({
          id: 1,
          cartId: 1,
          productId: 1,
          quantity: 2,
          Product: { id: 1, inventory: 10 },
          save: saveMock
        });

        await expect(CartService.updateCartItem(1, 15)).rejects.toThrow('Not enough inventory available');
        expect(saveMock).not.toHaveBeenCalled();
      });

      it('Lanzar error Item not found al intentar actualizar un itemId inexistente (999) - Invalida', async () => {
        CartItem.findByPk.mockResolvedValue(null);

        await expect(CartService.updateCartItem(999, 3)).rejects.toThrow('Item not found');
      });
    });

    describe('removeCartItem', () => {
      it('Eliminar con código 204 una linea existente (itemId: 1) de un carrito existente - Valida', async () => {
        const destroyMock = jest.fn().mockResolvedValue(true);
        CartItem.findByPk.mockResolvedValue({ id: 1, destroy: destroyMock });

        await CartService.removeCartItem(1);

        expect(destroyMock).toHaveBeenCalledTimes(1);
      });

      it('Regresar código 400 al intentar eliminar un itemId inexistente (999) de un carrito existente - Invalida', async () => {
        CartItem.findByPk.mockResolvedValue(null);

        await expect(CartService.removeCartItem(999)).rejects.toThrow('Item not found');
      });
    });
  })

  describe('Pruebas modelo sin modificaciones', () => {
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
  })

  describe('pruebas modelo con modificaciones', () => {

  })


});
