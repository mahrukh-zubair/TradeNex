'use strict';
const cartService      = require('../services/cart.service');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.userId);
  res.json({ success: true, data: cart });
});

exports.addOrUpdate = asyncHandler(async (req, res) => {
  const { variantId, quantity, batchId, productId } = req.body;

  // Must have either variantId or productId
  if (!variantId && !productId) {
    return res.status(400).json({
      success: false,
      message: 'Either variantId or productId is required',
    });
  }

  if (!quantity || +quantity < 1) {
    return res.status(400).json({
      success: false,
      message: 'quantity must be at least 1',
    });
  }

  const cart = await cartService.addOrUpdateItem(
    req.user.userId,
    variantId ? +variantId : null,
    +quantity,
    batchId   ? +batchId   : null,
    productId ? +productId : null,
  );

  res.status(200).json({ success: true, message: 'Cart updated', data: cart });
});

exports.removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(req.user.userId, +req.params.itemId);
  res.json({ success: true, message: 'Item removed', data: cart });
});

exports.clearCart = asyncHandler(async (req, res) => {
  const { cartId } = await cartService.getCart(req.user.userId);
  await cartService.clearCart(cartId);
  res.json({ success: true, message: 'Cart cleared', data: null });
});