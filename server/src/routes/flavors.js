import express from 'express';
import { cocktaildbClient } from '../services/cocktaildbClient.js';
import cache from '../middleware/cache.js';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

const readFallbackFlavors = async () => {
  const jsonPath = path.resolve(__dirname, '../data/fallbackFlavors.json');
  const rawData = await fs.readFile(jsonPath, 'utf8');
  return JSON.parse(rawData);
};

// Helper to paginated response matching the normal response structure
const paginateList = (list, page, pageSize) => {
  const start = (page - 1) * pageSize;
  const paginated = list.slice(start, start + pageSize);
  return {
    success: true,
    data: {
      results: paginated,
      total_count: list.length,
      page,
      page_size: pageSize,
      total_pages: Math.ceil(list.length / pageSize)
    },
    error: null
  };
};

// GET /api/flavors/search
router.get('/search', cache(), async (req, res, next) => {
  try {
    const q = req.query.q || '';
    const page = parseInt(req.query.page, 10) || 1;
    const pageSize = parseInt(req.query.page_size, 10) || 10;

    // Try upstream API first if search term is provided
    if (q.trim()) {
      try {
        const upstreamData = await cocktaildbClient.get('/cocktailRecipe-search/flavors', {
          params: {
            'molecule-name': q,
            page,
            page_size: pageSize
          }
        });
        
        let list = [];
        let totalCount = 0;
        
        if (upstreamData && typeof upstreamData === 'object') {
          list = upstreamData.payload || upstreamData.results || upstreamData.data || [];
          totalCount = upstreamData.total_count || list.length;
        } else if (Array.isArray(upstreamData)) {
          list = upstreamData;
          totalCount = list.length;
        }

        if (list.length > 0) {
          return res.json({
            success: true,
            data: {
              results: list,
              total_count: totalCount,
              page,
              page_size: pageSize,
              total_pages: Math.ceil(totalCount / pageSize)
            },
            error: null
          });
        }
      } catch (err) {
        console.warn('Upstream flavor search failed, using fallback:', err.message);
      }
    }

    // Fallback or empty query discover mode
    const fallbacks = await readFallbackFlavors();
    let filtered = fallbacks;

    if (q.trim()) {
      const qLower = q.toLowerCase();
      filtered = fallbacks.filter(f => 
        (f.common_name || '').toLowerCase().includes(qLower) ||
        (f.flavor_profile || []).some(profile => profile.toLowerCase().includes(qLower))
      );
    }

    return res.json(paginateList(filtered, page, pageSize));
  } catch (error) {
    next(error);
  }
});

// GET /api/flavors/:pubchemId/cocktails
router.get('/:pubchemId/cocktails', cache(), async (req, res, next) => {
  try {
    const pubchemId = req.params.pubchemId;
    const page = parseInt(req.query.page, 10) || 1;
    const pageSize = parseInt(req.query.page_size, 10) || 10;

    try {
      const upstreamData = await cocktaildbClient.get(`/cocktailRecipe-search/flavors/${pubchemId}/cocktails`, {
        params: { page, page_size: pageSize }
      });
      
      let list = [];
      let totalCount = 0;

      if (upstreamData && typeof upstreamData === 'object') {
        list = upstreamData.payload || upstreamData.results || upstreamData.data || [];
        totalCount = upstreamData.total_count || list.length;
      } else if (Array.isArray(upstreamData)) {
        list = upstreamData;
        totalCount = list.length;
      }

      return res.json({
        success: true,
        data: {
          results: list,
          total_count: totalCount,
          page,
          page_size: pageSize,
          total_pages: Math.ceil(totalCount / pageSize)
        },
        error: null
      });
    } catch (err) {
      console.warn(`Upstream cocktails fetch for pubchemId ${pubchemId} failed, using fallback:`, err.message);
    }

    // Fallback
    const fallbacks = await readFallbackFlavors();
    const flavor = fallbacks.find(f => String(f.pubchem_id) === String(pubchemId));
    const list = flavor ? flavor.cocktails || [] : [];
    
    // Format list items to match API response shape
    const formattedList = list.map(c => ({
      id: c.id,
      name: c.name
    }));

    return res.json(paginateList(formattedList, page, pageSize));
  } catch (error) {
    next(error);
  }
});

// GET /api/flavors/:pubchemId/ingredients
router.get('/:pubchemId/ingredients', cache(), async (req, res, next) => {
  try {
    const pubchemId = req.params.pubchemId;
    const page = parseInt(req.query.page, 10) || 1;
    const pageSize = parseInt(req.query.page_size, 10) || 10;

    try {
      const upstreamData = await cocktaildbClient.get(`/cocktailRecipe-search/flavors/${pubchemId}/ingredients`, {
        params: { page, page_size: pageSize }
      });
      
      let list = [];
      let totalCount = 0;

      if (upstreamData && typeof upstreamData === 'object') {
        list = upstreamData.payload || upstreamData.results || upstreamData.data || [];
        totalCount = upstreamData.total_count || list.length;
      } else if (Array.isArray(upstreamData)) {
        list = upstreamData;
        totalCount = list.length;
      }

      return res.json({
        success: true,
        data: {
          results: list,
          total_count: totalCount,
          page,
          page_size: pageSize,
          total_pages: Math.ceil(totalCount / pageSize)
        },
        error: null
      });
    } catch (err) {
      console.warn(`Upstream ingredients fetch for pubchemId ${pubchemId} failed, using fallback:`, err.message);
    }

    // Fallback
    const fallbacks = await readFallbackFlavors();
    const flavor = fallbacks.find(f => String(f.pubchem_id) === String(pubchemId));
    const list = flavor ? flavor.ingredients || [] : [];

    // Format list items to match API response shape
    const formattedList = list.map(i => ({
      id: i.id,
      name: i.name
    }));

    return res.json(paginateList(formattedList, page, pageSize));
  } catch (error) {
    next(error);
  }
});

export default router;
