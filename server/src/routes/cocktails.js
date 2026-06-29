import express from 'express';
import { cocktaildbClient } from '../services/cocktaildbClient.js';
import cache from '../middleware/cache.js';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// GET /api/cocktails/of-the-day (cached)
router.get('/of-the-day', cache(), async (req, res, next) => {
  try {
    const cocktailId = 100405;

    try {
      // Preferred endpoint that returns details, ingredients, and nutrition in one request
      const data = await cocktaildbClient.get(`/cocktailRecipe-search/cocktailDetails/${cocktailId}`);
      return res.json(data);
    } catch (err) {
      console.warn(`Preferred details lookup failed for ID ${cocktailId}. Falling back to basic ID endpoint. Error: ${err.message}`);
      const fallbackData = await cocktaildbClient.get(`/cocktailRecipe-search/CocktailId/${cocktailId}`);
      return res.json(fallbackData);
    }
  } catch (error) {
    next(error);
  }
});

// GET /api/cocktails/top-rated (cached)
router.get('/top-rated', cache(), async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    
    // Call upstream rating endpoint
    const responseData = await cocktaildbClient.get(`/cocktailRecipe-search/rating`, {
      params: {
        threshold: 4.5,
        page: 1,
        page_size: limit * 2 // Fetch more to allow proper sorting
      }
    });

    // Unpack data before sorting
    let list = [];
    if (Array.isArray(responseData)) {
      list = responseData;
    } else if (responseData && typeof responseData === 'object') {
      list = responseData.payload || responseData.results || responseData.data || [];
    }

    // Sort descending by Ratings
    list.sort((a, b) => {
      const ratingA = parseFloat(a.Ratings || a.rating || 0);
      const ratingB = parseFloat(b.Ratings || b.rating || 0);
      return ratingB - ratingA;
    });

    return res.json(list.slice(0, limit));
  } catch (error) {
    next(error);
  }
});

export default router;
