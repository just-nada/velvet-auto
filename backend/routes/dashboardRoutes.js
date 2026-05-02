const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

// Importer directement les handlers depuis dashboard.js
// (dashboard.js exporte son propre router, donc on le monte directement)
const dashboardRouter = require('./dashboard');

// Toutes les routes dashboard sont dans dashboard.js
module.exports = dashboardRouter;