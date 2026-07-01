import express from 'express';
import { cocktaildbClient } from '../services/cocktaildbClient.js';
import cache from '../middleware/cache.js';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

const normalizeIngredientList = (responseData) => {
  if (Array.isArray(responseData)) return responseData;
  if (responseData && typeof responseData === 'object') {
    return responseData.payload || responseData.results || responseData.data || [];
  }
  return [];
};

const normalizedPage = ({ page, pageSize, list, totalResults }) => ({
  success: true,
  data: {
    page,
    page_size: pageSize,
    total_results: totalResults,
    total_pages: Math.max(1, Math.ceil(totalResults / pageSize)),
    results: list
  },
  error: null
});

const matchesCategory = (item, category) => {
  if (category === 'All') return true;

  const catLower = category.toLowerCase();
  const genName = (item.Generic_Name || '').toLowerCase();
  const name = (item.Ingredient || '').toLowerCase();

  if (catLower === 'alcohol') {
    return (
      genName.includes('vodka') || genName.includes('rum') || genName.includes('gin') ||
      genName.includes('whisky') || genName.includes('tequila') || genName.includes('liqueur') ||
      genName.includes('wine') || genName.includes('vermouth') || genName.includes('beer') ||
      genName.includes('brandy') || genName.includes('bourbon') || genName.includes('champagne') ||
      name.includes('vodka') || name.includes('rum') || name.includes('gin') ||
      name.includes('whisky') || name.includes('tequila') || name.includes('liqueur') ||
      name.includes('vermouth') || name.includes('spirit') || name.includes('alcohol')
    );
  }

  if (catLower === 'juice') {
    return (
      genName.includes('juice') || genName.includes('fruit') || genName.includes('lime') ||
      genName.includes('lemon') || genName.includes('orange') || genName.includes('grape') ||
      genName.includes('berry') || genName.includes('apple') || genName.includes('tomato') ||
      name.includes('juice') || name.includes('lime') || name.includes('lemon') ||
      name.includes('orange') || name.includes('mint') || name.includes('ginger') ||
      name.includes('fruit')
    );
  }

  if (catLower === 'sweetener') {
    return (
      genName.includes('sugar') || genName.includes('honey') || genName.includes('syrup') ||
      genName.includes('sweet') || name.includes('sugar') || name.includes('honey') ||
      name.includes('syrup') || name.includes('grenadine') || name.includes('sweetener')
    );
  }

  if (catLower === 'mixer') {
    return (
      genName.includes('soda') || genName.includes('water') || genName.includes('cola') ||
      genName.includes('tonic') || genName.includes('ginger ale') || genName.includes('ginger beer') ||
      name.includes('soda') || name.includes('water') || name.includes('tonic') ||
      name.includes('cola') || name.includes('club') || name.includes('ginger ale')
    );
  }

  return true;
};

const readFallbackIngredients = async () => {
  const jsonPath = path.resolve(__dirname, '../data/fallbackIngredients.json');
  const rawData = await fs.readFile(jsonPath, 'utf8');
  return JSON.parse(rawData);
};

// GET /api/ingredients/frequency (cached)
router.get('/frequency', cache(), async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const pageSize = parseInt(req.query.page_size, 10) || 10;

    try {
      // Try upstream API
      const responseData = await cocktaildbClient.get('/cocktailRecipe-search/ingredientsByFrequency', {
        params: { page, page_size: pageSize }
      });

      const list = normalizeIngredientList(responseData);
      const totalResults = responseData?.total_results || responseData?.total || list.length;

      return res.json(normalizedPage({
        page: responseData?.page || page,
        pageSize: responseData?.page_size || pageSize,
        totalResults,
        list
      }));
    } catch (err) {
      console.warn(`Upstream ingredientsByFrequency failed: ${err.message}. Using curated fallback list.`);
      
      const allIngredients = await readFallbackIngredients();

      // Paginate manually
      const startIndex = (page - 1) * pageSize;
      const paginated = allIngredients.slice(startIndex, startIndex + pageSize);

      return res.json(normalizedPage({
        page,
        pageSize,
        totalResults: allIngredients.length,
        list: paginated
      }));
    }
  } catch (error) {
    next(error);
  }
});

// GET /api/ingredients/search
router.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q || '';
    const category = req.query.category || 'All';
    const page = parseInt(req.query.page, 10) || 1;
    const pageSize = parseInt(req.query.pageSize, 10) || 10;

    let list = [];

    try {
      const responseData = await cocktaildbClient.get('/cocktailRecipe-search/ingredientSearch', {
        params: {
          ingredient: q,
          page: 1, // Fetch a larger set to allow category filtering if a category is specified
          page_size: category !== 'All' ? 100 : pageSize
        }
      });

      list = normalizeIngredientList(responseData);
    } catch (err) {
      console.warn(`Upstream ingredientSearch failed: ${err.message}. Using curated fallback list.`);
      const fallbackIngredients = await readFallbackIngredients();
      const query = q.trim().toLowerCase();
      list = fallbackIngredients.filter((item) => {
        if (!query) return true;
        return (
          (item.Ingredient || '').toLowerCase().includes(query) ||
          (item.Generic_Name || '').toLowerCase().includes(query)
        );
      });
    }

    // Filter by Category locally
    if (category !== 'All') {
      list = list.filter((item) => matchesCategory(item, category));
    }

    // Paginate filtered results
    const startIndex = (page - 1) * pageSize;
    const paginatedList = list.slice(startIndex, startIndex + pageSize);

    return res.json(normalizedPage({
      page,
      pageSize,
      totalResults: list.length,
      list: paginatedList
    }));
  } catch (error) {
    next(error);
  }
});

export default router;
