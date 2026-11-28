const { default: fc } = require("fast-check")
const CartService = require('../../services/cartService');
const Cart = require('../../models/cart');
const Product = require('../../models/product');
const CartItem = require('../../models/cartItem');

const addItemFuzzer = fc.integer({ min: 2, max: 50 }).chain((inventory) =>
  fc.integer({ min: 0, max: inventory - 2 }).chain((existingQty) =>
    fc.record({
      inventory: fc.constant(inventory),
      existingQty: fc.constant(existingQty),
      quantity: fc.integer({ min: 2, max: inventory - existingQty })
    })
  )
);

describe('Propiedad / Fuzzing sobre CartService.addItemToCart', () => {
  test('Acepta un número entero positivo mayor que 1 que no supere el inventario', async () => {
    await fc.assert(
      fc.asyncProperty(addItemFuzzer, async ({ inventory, existingQty, quantity }) => {
        jest.restoreAllMocks();

        jest.spyOn(Cart, 'findByPk').mockResolvedValue({ id: 1, status: 'active' });
        jest.spyOn(Product, 'findByPk').mockResolvedValue({ id: 10, inventory });

        const saveMock = jest.fn().mockResolvedValue(true);
        const existingItem = existingQty > 0 ? { quantity: existingQty, save: saveMock } : null;

        jest.spyOn(CartItem, 'findOne').mockResolvedValue(existingItem);
        const createSpy = jest.spyOn(CartItem, 'create').mockImplementation(async (data) => data);

        const cantidadTotalEnCarrito = existingQty + quantity;
        const result = await CartService.addItemToCart(1, 10, quantity);
        expect(result.quantity).toBe(cantidadTotalEnCarrito);

        if (existingQty > 0) {
          expect(saveMock).toHaveBeenCalledTimes(1);
          expect(createSpy).not.toHaveBeenCalled();
        } else {
          expect(createSpy).toHaveBeenCalledTimes(1);
          expect(saveMock).not.toHaveBeenCalled();
        }
      }),
      { numRuns: 200, seed: 20261130 }
    );
  });
});
