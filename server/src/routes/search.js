import express from 'express';
import { cocktaildbClient } from '../services/cocktaildbClient.js';

const router = express.Router();

// GET /api/cocktails/search/title?q=
router.get('/title', async (req, res, next) => {
  try {
    const q = req.query.q || '';
    const data = await cocktaildbClient.get('/cocktailRecipe-search/Name', {
      params: {
        recipeName: q
      }
    });
    return res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/cocktails/suggest?q=
router.get('/suggest', async (req, res, next) => {
  try {
    const q = req.query.q || '';
    const data = await cocktaildbClient.get('/cocktailRecipe-search/suggestions', {
      params: {
        query: q,
        limit: 10
      }
    });
    return res.json(data);
  } catch (error) {
    next(error);
  }
});

// POST /api/cocktails/search/ingredients
router.post('/ingredients', async (req, res, next) => {
  try {
    const { used = [], notUsed = [], page = 1 } = req.body;

    // Use the advancedSearch endpoint to handle both positive and negative ingredient filters
    const data = await cocktaildbClient.post('/cocktailRecipe-search/advancedSearch', {
      includeIngredients: Array.isArray(used) ? used : [used].filter(Boolean),
      excludeIngredients: Array.isArray(notUsed) ? notUsed : [notUsed].filter(Boolean),
      page: parseInt(page, 10) || 1,
      page_size: 10
    });

    return res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/cocktails/search/flavour-compound?q=
router.get('/flavour-compound', async (req, res, next) => {
  // STUB ONLY: Return 501 to enable a friendly "coming soon" state in the frontend
  return res.status(501).json({
    success: false,
    error: 'Flavour compound search is coming soon'
  });
});

export default router;
