'use strict';
const Joi = require('joi');

const flexibleBoolean = Joi.alternatives().try(
  Joi.boolean(),
  Joi.string().valid('true', 'false').custom((val) => val === 'true')
).default(false);

// Only accepts actual numbers or numeric strings like "1", "42"
// Empty string and null are treated as "no category selected"
const numericId = Joi.alternatives().try(
  Joi.number().integer().positive(),
  Joi.string().regex(/^\d+$/).custom((val) => parseInt(val))
).optional().allow('', null);

const createProductSchema = Joi.object({
  categoryId:               numericId,
  sku:                      Joi.string().max(50).required(),
  name:                     Joi.string().max(120).required(),
  description:              Joi.string().max(2000).optional().allow('', null),
  specifications:           Joi.string().max(2000).optional().allow('', null),
  basePrice:                Joi.alternatives().try(
                              Joi.number().min(0),
                              Joi.string().regex(/^\d+(\.\d+)?$/).custom(v => parseFloat(v))
                            ).required(),
  stockQty:                 Joi.alternatives().try(
                              Joi.number().integer().min(0),
                              Joi.string().regex(/^\d+$/).custom(v => parseInt(v))
                            ).optional().allow('', null).default(0),
  hasTrademarkBadge:        flexibleBoolean,
  hasVerifiedSupplierLabel: flexibleBoolean,
  variants:                 Joi.string().optional().allow('', null),
});

const updateProductSchema = Joi.object({
  categoryId:               Joi.number().integer().positive().optional(),
  name:                     Joi.string().max(120),
  description:              Joi.string().max(2000).allow('', null),
  specifications:           Joi.string().max(2000).allow('', null),
  basePrice:                Joi.number().min(0),
  stockQty:                 Joi.number().integer().min(0),
  hasTrademarkBadge:        Joi.boolean(),
  hasVerifiedSupplierLabel: Joi.boolean(),
  isActive:                 Joi.boolean(),
}).min(1);

const productQuerySchema = Joi.object({
  search:     Joi.string().max(100).optional().allow(''),
  categoryId: Joi.alternatives().try(
                Joi.number().integer().positive(),
                Joi.string().regex(/^\d+$/).custom(v => parseInt(v))
              ).optional().allow('', null),
  inStock:    Joi.string().valid('true', 'false', '').optional().allow(''),
  page:       Joi.number().integer().min(1).default(1),
  limit:      Joi.number().integer().min(1).max(100).default(12),
});

module.exports = { createProductSchema, updateProductSchema, productQuerySchema };