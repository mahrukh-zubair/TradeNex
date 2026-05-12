'use strict';
const { getPool, sql } = require('../config/db');

// ── Get or create active cart for user ────────────────────────
const getOrCreateActiveCart = async (userId) => {
  const pool = await getPool();

  // Check for existing active cart first
  const existing = await pool.request()
    .input('uid', sql.Int, userId)
    .query("SELECT CartID FROM Carts WHERE UserID = @uid AND Status = 'Active'");

  if (existing.recordset.length) {
    return existing.recordset[0].CartID;
  }

  // No active cart — create one
  // Use MERGE to avoid race condition on simultaneous requests
  const result = await pool.request()
    .input('uid', sql.Int, userId)
    .query(`
      MERGE Carts AS target
      USING (SELECT @uid AS UserID) AS source
        ON target.UserID = source.UserID
       AND target.Status = 'Active'
      WHEN NOT MATCHED THEN
        INSERT (UserID, Status)
        VALUES (@uid, 'Active')
      OUTPUT INSERTED.CartID;
    `);

  // If MERGE matched (race condition — another request just created it)
  if (!result.recordset.length) {
    const retry = await pool.request()
      .input('uid', sql.Int, userId)
      .query("SELECT CartID FROM Carts WHERE UserID = @uid AND Status = 'Active'");
    return retry.recordset[0].CartID;
  }

  return result.recordset[0].CartID;
};

// ── Get cart with full item details ──────────────────────────
const getCart = async (userId) => {
  const pool   = await getPool();
  const cartId = await getOrCreateActiveCart(userId);

  const items = await pool.request()
    .input('cartId', sql.Int, cartId)
    .query(`
      SELECT
        ci.CartItemID,
        ci.VariantID,
        ci.Quantity,
        ci.BatchID,
        pv.VariantName,
        pv.VariantValue,
        pv.VariantPriceDelta,
        p.ProductID,
        p.Name    AS ProductName,
        p.BasePrice,
        p.SKU,
        (p.BasePrice + pv.VariantPriceDelta)                         AS UnitPrice,
        (ci.Quantity * (p.BasePrice + pv.VariantPriceDelta))         AS LineTotal,
        img.ImageUrl                                                  AS PrimaryImageUrl,
        ISNULL(pv.VariantStockQty, p.StockQty)                       AS AvailableStock
      FROM CartItems ci
      JOIN ProductVariants pv ON ci.VariantID  = pv.VariantID
      JOIN Products p         ON pv.ProductID  = p.ProductID
      LEFT JOIN (
        SELECT ProductID, MIN(ImageUrl) AS ImageUrl
        FROM ProductImages WHERE IsPrimary = 1 GROUP BY ProductID
      ) img ON img.ProductID = p.ProductID
      WHERE ci.CartID = @cartId
    `);

  const cartTotal = items.recordset.reduce((s, i) => s + Number(i.LineTotal), 0);
  return {
    cartId,
    items:     items.recordset,
    cartTotal: Math.round(cartTotal * 100) / 100,
  };
};

// ── Ensure product has at least one variant ───────────────────
// Products without variants get a "Default" variant auto-created
// This keeps CartItems.VariantID non-null without changing schema
const ensureVariantExists = async (productId) => {
  const pool = await getPool();

  // Check if product already has variants
  const existing = await pool.request()
    .input('pid', sql.Int, productId)
    .query(`
      SELECT TOP 1 VariantID
      FROM ProductVariants
      WHERE ProductID = @pid AND IsActive = 1
    `);

  if (existing.recordset.length) {
    return existing.recordset[0].VariantID;
  }

  // No variants — create a default one
  const result = await pool.request()
    .input('pid', sql.Int, productId)
    .query(`
      INSERT INTO ProductVariants
        (ProductID, VariantName, VariantValue, VariantPriceDelta, IsActive)
      OUTPUT INSERTED.VariantID
      VALUES (@pid, 'Default', 'Standard', 0.00, 1)
    `);

  return result.recordset[0].VariantID;
};

// ── Resolve variantId — handles null/undefined for no-variant products ─
const resolveVariantId = async (productId, variantId) => {
  if (variantId) return +variantId;
  if (!productId) throw Object.assign(
    new Error('Either variantId or productId is required'),
    { statusCode: 400 }
  );
  return ensureVariantExists(productId);
};

// ── Add or update cart item ───────────────────────────────────
const addOrUpdateItem = async (userId, variantId, quantity, batchId = null, productId = null) => {
  const pool   = await getPool();
  const cartId = await getOrCreateActiveCart(userId);

  // Resolve the variantId (auto-create default if product has none)
  const resolvedVariantId = await resolveVariantId(productId, variantId);

  // ── Stock validation ──────────────────────────────────────
  if (batchId) {
    const batchCheck = await pool.request()
      .input('bid', sql.Int, batchId)
      .input('vid', sql.Int, resolvedVariantId)
      .query(`
        SELECT pb.BatchID, pb.QuantityAvailable
        FROM Product_Batches pb
        JOIN ProductVariants pv ON pv.ProductID = pb.ProductID
        WHERE pb.BatchID    = @bid
          AND pv.VariantID  = @vid
          AND pb.QuantityAvailable > 0
          AND (pb.ExpiryDate IS NULL OR pb.ExpiryDate > GETDATE())
      `);

    if (!batchCheck.recordset.length)
      throw Object.assign(
        new Error('This specific batch is no longer available'),
        { statusCode: 400 }
      );

    if (quantity > batchCheck.recordset[0].QuantityAvailable)
      throw Object.assign(
        new Error(`Only ${batchCheck.recordset[0].QuantityAvailable} units available in this batch`),
        { statusCode: 400 }
      );
  } else {
    const check = await pool.request()
      .input('vid', sql.Int, resolvedVariantId)
      .query(`
        SELECT ISNULL(pv.VariantStockQty, p.StockQty) AS EffectiveStock
        FROM ProductVariants pv
        JOIN Products p ON pv.ProductID = p.ProductID
        WHERE pv.VariantID = @vid AND pv.IsActive = 1 AND p.IsActive = 1
      `);

    if (!check.recordset.length)
      throw Object.assign(new Error('Product variant not found'), { statusCode: 404 });

    if (quantity > check.recordset[0].EffectiveStock)
      throw Object.assign(
        new Error(`Only ${check.recordset[0].EffectiveStock} units available in stock`),
        { statusCode: 400 }
      );
  }

  // ── Check if this exact combination already exists in cart ─
  const existing = await pool.request()
    .input('cartId',  sql.Int, cartId)
    .input('vid',     sql.Int, resolvedVariantId)
    .input('batchId', sql.Int, batchId || null)
    .query(`
      SELECT CartItemID
      FROM CartItems
      WHERE CartID    = @cartId
        AND VariantID = @vid
        AND (
          (@batchId IS NULL AND BatchID IS NULL) OR
          BatchID = @batchId
        )
    `);

  if (existing.recordset.length) {
    // Update existing item
    await pool.request()
      .input('itemId', sql.Int, existing.recordset[0].CartItemID)
      .input('qty',    sql.Int, quantity)
      .query(`
        UPDATE CartItems
        SET Quantity  = @qty,
            UpdatedAt = GETDATE()
        WHERE CartItemID = @itemId
      `);
  } else {
    // Insert new item
    await pool.request()
      .input('cartId',  sql.Int, cartId)
      .input('vid',     sql.Int, resolvedVariantId)
      .input('qty',     sql.Int, quantity)
      .input('batchId', sql.Int, batchId || null)
      .query(`
        INSERT INTO CartItems (CartID, VariantID, Quantity, BatchID)
        VALUES (@cartId, @vid, @qty, @batchId)
      `);
  }

  return getCart(userId);
};

// ── Remove item ───────────────────────────────────────────────
const removeItem = async (userId, cartItemId) => {
  const pool   = await getPool();
  const cartId = await getOrCreateActiveCart(userId);
  await pool.request()
    .input('itemId', sql.Int, cartItemId)
    .input('cartId', sql.Int, cartId)
    .query('DELETE FROM CartItems WHERE CartItemID = @itemId AND CartID = @cartId');
  return getCart(userId);
};

// ── Clear cart ────────────────────────────────────────────────
const clearCart = async (cartId) => {
  const pool = await getPool();
  await pool.request()
    .input('cartId', sql.Int, cartId)
    .query('DELETE FROM CartItems WHERE CartID = @cartId');
};

// ── Mark cart converted ───────────────────────────────────────
const markCartConverted = async (cartId) => {
  const pool = await getPool();
  await pool.request()
    .input('cartId', sql.Int, cartId)
    .query(`
      UPDATE Carts
      SET Status    = 'Converted',
          UpdatedAt = GETDATE()
      WHERE CartID = @cartId
        AND Status = 'Active'
    `);
  // After converting, immediately verify no orphan Active carts exist
  // (defensive cleanup)
};

module.exports = {
  getCart,
  addOrUpdateItem,
  removeItem,
  clearCart,
  markCartConverted,
  getOrCreateActiveCart,
  ensureVariantExists,
};