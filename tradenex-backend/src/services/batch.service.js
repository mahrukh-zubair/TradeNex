'use strict';
const { getPool, sql } = require('../config/db');

// ── GET all batches for a product ─────────────────────────────
const getProductBatches = async (productId) => {
  const pool = await getPool();
  const res  = await pool.request()
    .input('pid', sql.Int, productId)
    .query(`
      SELECT
        BatchID, BatchCode, ProductionDate, ExpiryDate,
        PigmentHexCode, ColorR, ColorG, ColorB,
        TensileStrengthPSI, ViscosityIndex,
        QuantityProduced, QuantityAvailable, IsAvailable,
        CreatedAt
      FROM Product_Batches
      WHERE ProductID = @pid
      ORDER BY ProductionDate DESC
    `);
  return res.recordset;
};

// ── CREATE a batch (Admin) ────────────────────────────────────
const createBatch = async (data, adminUserId) => {
  const pool = await getPool();
  const res  = await pool.request()
    .input('productId',      sql.Int,          data.productId)
    .input('productionDate', sql.Date,         data.productionDate)
    .input('expiryDate',     sql.Date,         data.expiryDate     || null)
    .input('batchCode',      sql.NVarChar(50), data.batchCode)
    .input('supplierRef',    sql.NVarChar(100),data.supplierBatchRef || null)
    .input('qtyProduced',    sql.Int,          data.quantityProduced)
    .input('qtyAvailable',   sql.Int,          data.quantityAvailable)
    .input('pigmentHex',     sql.Char(6),      data.pigmentHexCode  || null)
    .input('tensile',        sql.Decimal(10,2),data.tensileStrengthPsi || null)
    .input('viscosity',      sql.Decimal(8,3), data.viscosityIndex  || null)
    .input('createdBy',      sql.Int,          adminUserId)
    .query(`
      INSERT INTO Product_Batches
        (ProductID, ProductionDate, ExpiryDate, BatchCode, SupplierBatchRef,
         QuantityProduced, QuantityAvailable, PigmentHexCode,
         TensileStrengthPSI, ViscosityIndex, CreatedBy)
      OUTPUT
        INSERTED.BatchID, INSERTED.BatchCode, INSERTED.QuantityAvailable,
        INSERTED.PigmentHexCode, INSERTED.TensileStrengthPSI
      VALUES
        (@productId, @productionDate, @expiryDate, @batchCode, @supplierRef,
         @qtyProduced, @qtyAvailable, @pigmentHex,
         @tensile, @viscosity, @createdBy)
    `);
  return res.recordset[0];
};

// ── UPDATE batch stock ────────────────────────────────────────
const updateBatchStock = async (batchId, newQty) => {
  const pool = await getPool();
  await pool.request()
    .input('bid', sql.Int, batchId)
    .input('qty', sql.Int, newQty)
    .query(`
      UPDATE Product_Batches
      SET QuantityAvailable = @qty, UpdatedAt = GETDATE()
      WHERE BatchID = @bid
    `);
};

// ── THE CORE: Find similar batches via stored procedure ───────
const findSimilarBatches = async (sourceBatchId, minScore = 95, maxResults = 5) => {
  const pool = await getPool();

  // Execute the stored procedure
  const res = await pool.request()
    .input('SourceBatchID',      sql.Int,           sourceBatchId)
    .input('MinSimilarityScore', sql.Decimal(5,2),  minScore)
    .input('MaxResults',         sql.Int,           maxResults)
    .execute('usp_FindSimilarBatches');

  // The SP returns two result sets:
  // [0] = exact match (may be empty)
  // [1] = similar alternatives
  const exactMatch   = res.recordsets[0] || [];
  const alternatives = res.recordsets[1] || [];

  return {
    exactMatch:   exactMatch[0]  || null,
    alternatives: alternatives,
    hasExactMatch: exactMatch.length > 0,
  };
};

// ── Register batch usage against a project ────────────────────
const registerBatchToProject = async (data) => {
  const pool = await getPool();
  await pool.request()
    .input('userId',      sql.Int,          data.userId)
    .input('projectName', sql.NVarChar(200),data.projectName)
    .input('projectRef',  sql.NVarChar(100),data.projectRef  || null)
    .input('orderId',     sql.Int,          data.orderId)
    .input('orderItemId', sql.Int,          data.orderItemId)
    .input('batchId',     sql.Int,          data.batchId)
    .input('productId',   sql.Int,          data.productId)
    .input('qtyUsed',     sql.Int,          data.quantityUsed)
    .input('notes',       sql.NVarChar(500),data.notes || null)
    .query(`
      INSERT INTO Project_Batch_Registry
        (UserID, ProjectName, ProjectRef, OrderID, OrderItemID,
         BatchID, ProductID, QuantityUsed, Notes)
      VALUES
        (@userId, @projectName, @projectRef, @orderId, @orderItemId,
         @batchId, @productId, @qtyUsed, @notes)
    `);
};

// ── Get all batches used in a project (for re-order) ──────────
const getProjectBatches = async (userId, projectName) => {
  const pool = await getPool();
  const res  = await pool.request()
    .input('uid',     sql.Int,          userId)
    .input('project', sql.NVarChar(200),projectName)
    .query(`
      SELECT
        r.RegistryID,
        r.BatchID,
        r.ProductID,
        r.QuantityUsed,
        r.UsedAt,
        r.Notes,
        r.ProjectRef,
        pb.BatchCode,
        pb.PigmentHexCode,
        pb.TensileStrengthPSI,
        pb.ViscosityIndex,
        pb.QuantityAvailable    AS BatchCurrentStock,
        pb.IsAvailable          AS BatchStillAvailable,
        p.Name                  AS ProductName,
        p.BasePrice
      FROM Project_Batch_Registry r
      JOIN Product_Batches pb ON r.BatchID    = pb.BatchID
      JOIN Products p         ON r.ProductID  = p.ProductID
      WHERE r.UserID      = @uid
        AND r.ProjectName = @project
      ORDER BY r.UsedAt DESC
    `);
  return res.recordset;
};

// ── Full re-order check for a project ────────────────────────
// For each batch used in the project:
// 1. Check if exact batch is still available
// 2. If not, find the best similar batch
const getReorderPlan = async (userId, projectName) => {
  const projectBatches = await getProjectBatches(userId, projectName);

  const plan = await Promise.all(
    projectBatches.map(async (item) => {
      // Check exact availability
      if (item.BatchStillAvailable) {
        return {
          ...item,
          status:       'ExactAvailable',
          recommendation: null,
          message:      `✅ Original batch ${item.BatchCode} is available`,
        };
      }

      // Exact batch out of stock — run similarity engine
      const similar = await findSimilarBatches(item.BatchID, 95, 3);

      if (similar.alternatives.length > 0) {
        const best = similar.alternatives[0];
        return {
          ...item,
          status:         'AlternativeFound',
          recommendation: best,
          message:        `⚠️ Original batch unavailable. Best match: ${best.BatchCode} (${best.SimilarityScore}% similar)`,
        };
      }

      return {
        ...item,
        status:         'NoMatch',
        recommendation: null,
        message:        `❌ No similar batch found above 95% threshold for ${item.ProductName}`,
      };
    })
  );

  return {
    projectName,
    totalItems:     plan.length,
    exactMatches:   plan.filter(p => p.status === 'ExactAvailable').length,
    alternatives:   plan.filter(p => p.status === 'AlternativeFound').length,
    unavailable:    plan.filter(p => p.status === 'NoMatch').length,
    items:          plan,
  };
};

// ── Get reorder plan from a specific order ────────────────────
// For each item in the order, check if original batch is available
// or find a similar one above 95% threshold
const getReorderPlanFromOrder = async (userId, orderId) => {
  const pool = await getPool();

  // Verify order belongs to user and is in a reorderable state
  const orderCheck = await pool.request()
    .input('orderId', sql.Int, orderId)
    .input('userId',  sql.Int, userId)
    .query(`
      SELECT o.OrderID, o.OrderStatus, o.PaymentStatus
      FROM Orders o
      WHERE o.OrderID = @orderId AND o.UserID = @userId
    `);

  if (!orderCheck.recordset.length)
    throw Object.assign(new Error('Order not found'), { statusCode: 404 });

  // Get all items from that order with their batch info
  const itemsRes = await pool.request()
    .input('orderId', sql.Int, orderId)
    .query(`
      SELECT
        oi.OrderItemID,
        oi.VariantID,
        oi.Quantity,
        oi.UnitPrice,
        oi.BatchID,
        pv.VariantName,
        pv.VariantValue,
        pv.ProductID,
        p.Name       AS ProductName,
        p.SKU,
        p.BasePrice,
        pb.BatchCode,
        pb.PigmentHexCode,
        pb.TensileStrengthPSI,
        pb.ViscosityIndex,
        pb.QuantityAvailable AS BatchCurrentStock,
        pb.IsAvailable       AS BatchStillAvailable
      FROM OrderItems oi
      JOIN ProductVariants pv ON oi.VariantID  = pv.VariantID
      JOIN Products p         ON pv.ProductID  = p.ProductID
      LEFT JOIN Product_Batches pb ON oi.BatchID = pb.BatchID
      WHERE oi.OrderID = @orderId
    `);

  const items = itemsRes.recordset;

  // For each item build the reorder plan
  const plan = await Promise.all(
    items.map(async (item) => {
      // Case 1: No batch info on original order (ordered before batch system)
      if (!item.BatchID) {
        // Just check generic variant stock
        const stockCheck = await pool.request()
          .input('vid', sql.Int, item.VariantID)
          .query(`
            SELECT
              ISNULL(pv.VariantStockQty, p.StockQty) AS AvailableStock
            FROM ProductVariants pv
            JOIN Products p ON pv.ProductID = p.ProductID
            WHERE pv.VariantID = @vid AND pv.IsActive = 1 AND p.IsActive = 1
          `);

        const stock = stockCheck.recordset[0]?.AvailableStock || 0;
        return {
          ...item,
          status:         stock > 0 ? 'GenericAvailable' : 'NoMatch',
          recommendation: null,
          availableStock: stock,
          message:        stock > 0
            ? `✅ ${item.ProductName} is available (${stock} units in stock)`
            : `❌ ${item.ProductName} is currently out of stock`,
        };
      }

      // Case 2: Has batch — check if exact batch still has stock
      if (item.BatchStillAvailable) {
        return {
          ...item,
          status:         'ExactAvailable',
          recommendation: null,
          availableStock: item.BatchCurrentStock,
          message:        `✅ Original batch ${item.BatchCode} is available (${item.BatchCurrentStock} units)`,
        };
      }

      // Case 3: Exact batch out of stock — run similarity engine
      const similar = await findSimilarBatches(item.BatchID, 95, 5);

      if (similar.alternatives?.length > 0) {
        const best = similar.alternatives[0];
        return {
          ...item,
          status:         'AlternativeFound',
          recommendation: best,
          availableStock: best.QuantityAvailable,
          message:        `⚠️ Original batch unavailable. Best match: ${best.BatchCode} (${best.SimilarityScore}% similar)`,
        };
      }

      return {
        ...item,
        status:         'NoMatch',
        recommendation: null,
        availableStock: 0,
        message:        `❌ No matching batch found above 95% threshold for ${item.ProductName}`,
      };
    })
  );

  return {
    orderId,
    totalItems:     plan.length,
    exactMatches:   plan.filter(p => p.status === 'ExactAvailable').length,
    genericMatches: plan.filter(p => p.status === 'GenericAvailable').length,
    alternatives:   plan.filter(p => p.status === 'AlternativeFound').length,
    unavailable:    plan.filter(p => p.status === 'NoMatch').length,
    items:          plan,
  };
};

// ── Get user's registered projects ───────────────────────────
const getMyProjects = async (userId) => {
  const pool = await getPool();
  const res  = await pool.request()
    .input('uid', sql.Int, userId)
    .query(`
      SELECT
        ProjectName,
        ProjectRef,
        COUNT(DISTINCT BatchID)  AS TotalBatches,
        MAX(UsedAt)              AS LastUsed
      FROM Project_Batch_Registry
      WHERE UserID = @uid
      GROUP BY ProjectName, ProjectRef
      ORDER BY MAX(UsedAt) DESC
    `);
  return res.recordset;
};

// Make sure to add both to module.exports:
module.exports = {
  getProductBatches,
  createBatch,
  updateBatchStock,
  findSimilarBatches,
  registerBatchToProject,
  getProjectBatches,
  getReorderPlan,
  getReorderPlanFromOrder,  // ← new
  getMyProjects,            // ← new
};

