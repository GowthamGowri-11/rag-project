const express = require('express');
const router = express.Router();
const aiClient = require('../services/aiServiceClient');

// POST /api/chat/query
router.post('/query', async (req, res, next) => {
  try {
    const { query, domain_override, retrieval_strategy_override, history } = req.body;
    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Query text is required' });
    }

    const payload = {
      query: query.trim(),
      domain_override: domain_override ? domain_override.trim() : null,
      retrieval_strategy_override: retrieval_strategy_override || null,
      history: Array.isArray(history) ? history.slice(-8) : []
    };

    console.log(`[Gateway] Dispatching query to AI service: "${payload.query}"`);
    const result = await aiClient.query(payload);
    res.json(result);
  } catch (err) {
    console.error(`[Gateway] Query forwarding error:`, err.message);
    if (err.message.includes('fetch failed') || err.message.includes('ECONNREFUSED') || err.message.includes('ECONNRESET')) {
      return res.status(503).json({
        error: 'AI Service is currently offline or loading models. Please verify that the Python AI service (app.py) is running on port 8000.'
      });
    }
    // Forward the upstream AI service error message directly
    const statusMatch = err.message.match(/\((\d{3})\)/);
    const status = statusMatch ? parseInt(statusMatch[1]) : 500;
    return res.status(status).json({
      error: err.message || 'Internal server error in query pipeline'
    });
  }
});


module.exports = router;
