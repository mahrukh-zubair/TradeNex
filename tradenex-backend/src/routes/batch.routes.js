'use strict';
const router       = require('express').Router();
const { authenticate }               = require('../middleware/auth.middleware');
const { authorize, requireApproved } = require('../middleware/rbac.middleware');
const { asyncHandler }               = require('../middleware/errorHandler');
const batchService                   = require('../services/batch.service');

// Get all batches for a product (Admin)
router.get('/product/:productId',
  authenticate, authorize('Admin'),
  asyncHandler(async (req, res) => {
    const batches = await batchService.getProductBatches(+req.params.productId);
    res.json({ success: true, data: batches });
  })
);

// Create a batch (Admin)
router.post('/',
  authenticate, authorize('Admin'),
  asyncHandler(async (req, res) => {
    const batch = await batchService.createBatch(req.body, req.user.userId);
    res.status(201).json({ success: true, message: 'Batch created', data: batch });
  })
);

// Get similar batches for a source batch
router.get('/similar/:batchId',
  authenticate, requireApproved,
  asyncHandler(async (req, res) => {
    const { minScore = 95, limit = 5 } = req.query;
    const result = await batchService.findSimilarBatches(
      +req.params.batchId, +minScore, +limit
    );
    res.json({ success: true, data: result });
  })
);

// Get reorder plan for a project
router.get('/reorder-plan',
  authenticate, authorize('Customer'), requireApproved,
  asyncHandler(async (req, res) => {
    const { projectName } = req.query;
    if (!projectName)
      return res.status(400).json({ success: false, message: 'projectName required' });
    const plan = await batchService.getReorderPlan(req.user.userId, projectName);
    res.json({ success: true, data: plan });
  })
);

// Reorder from a specific order — checks batch availability per item
router.get('/reorder-from-order/:orderId',
  authenticate, authorize('Customer'), requireApproved,
  asyncHandler(async (req, res) => {
    const plan = await batchService.getReorderPlanFromOrder(
      req.user.userId, +req.params.orderId
    );
    res.json({ success: true, data: plan });
  })
);

// Register batch to project
router.post('/register-project',
  authenticate, authorize('Customer'), requireApproved,
  asyncHandler(async (req, res) => {
    await batchService.registerBatchToProject({
      ...req.body, userId: req.user.userId,
    });
    res.status(201).json({ success: true, message: 'Batch registered to project' });
  })
);

// Get user's projects
router.get('/my-projects',
  authenticate, authorize('Customer'), requireApproved,
  asyncHandler(async (req, res) => {
    const projects = await batchService.getMyProjects(req.user.userId);
    res.json({ success: true, data: projects });
  })
);

module.exports = router;