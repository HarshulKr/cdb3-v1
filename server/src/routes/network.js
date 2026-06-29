import express from 'express';
import { cocktaildbClient } from '../services/cocktaildbClient.js';

const router = express.Router();

// GET /api/network/cocktail/:id
router.get('/cocktail/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    // 1. Fetch center cocktail to get its title
    let centerCocktail;
    try {
      centerCocktail = await cocktaildbClient.get(`/cocktailRecipe-search/CocktailId/${id}`);
    } catch (err) {
      console.warn(`CocktailId lookup failed for network center ${id}. Trying details lookup fallback.`);
      centerCocktail = await cocktaildbClient.get(`/cocktailRecipe-search/cocktailDetails/${id}`);
    }

    let centerObj = {};
    if (centerCocktail && typeof centerCocktail === 'object') {
      centerObj = centerCocktail.payload || centerCocktail.results || centerCocktail.data || centerCocktail;
      if (Array.isArray(centerObj)) centerObj = centerObj[0] || {};
    }

    const centerTitle = centerObj.Cocktail_Title || 'Focal Cocktail';
    const centerId = `c_${id}`;

    // 2. Fetch related cocktails (surrounding ring) and ingredients in parallel
    const [relatedRes, ingredientsRes] = await Promise.allSettled([
      cocktaildbClient.get(`/cocktailRecipe-search/relatedCocktails/${id}`, {
        params: { limit: 5 }
      }),
      cocktaildbClient.get(`/cocktailRecipe-search/ingredientsByCocktail`, {
        params: { cocktailTitle: centerTitle }
      })
    ]);

    const nodes = [
      { id: centerId, name: centerTitle, type: 'cocktail', val: 20 }
    ];
    const links = [];

    // Process related cocktails
    if (relatedRes.status === 'fulfilled') {
      const data = relatedRes.value;
      let relatedList = [];
      if (Array.isArray(data)) {
        relatedList = data;
      } else if (data && typeof data === 'object') {
        relatedList = data.payload || data.results || data.data || [];
      }
      if (!Array.isArray(relatedList)) {
        relatedList = [];
      }

      relatedList.forEach(item => {
        const rId = item.Cocktail_ID || item.id;
        const rTitle = item.Cocktail_Title || item.name;
        if (rId && rTitle && String(rId) !== String(id)) {
          const nodeId = `c_${rId}`;
          if (!nodes.some(n => n.id === nodeId)) {
            nodes.push({ id: nodeId, name: rTitle, type: 'cocktail', val: 12 });
          }
          links.push({ source: centerId, target: nodeId });
        }
      });
    }

    // Process ingredients used in this cocktail
    if (ingredientsRes.status === 'fulfilled') {
      const data = ingredientsRes.value;
      let ingredientList = [];
      if (Array.isArray(data)) {
        ingredientList = data;
      } else if (data && typeof data === 'object') {
        ingredientList = data.payload || data.results || data.data || [];
      }
      if (!Array.isArray(ingredientList)) {
        ingredientList = [];
      }

      ingredientList.forEach(item => {
        const iName = item.Ingredient_Name || item.ingredientName || item.name || (typeof item === 'string' ? item : null);
        if (iName) {
          const nodeId = `i_${iName}`;
          if (!nodes.some(n => n.id === nodeId)) {
            nodes.push({ id: nodeId, name: iName, type: 'ingredient', val: 8 });
          }
          links.push({ source: centerId, target: nodeId });
        }
      });
    }

    return res.json({ nodes, links });
  } catch (error) {
    next(error);
  }
});

// GET /api/network/ingredient/:name
router.get('/ingredient/:name', async (req, res, next) => {
  try {
    const { name } = req.params;
    const centerId = `i_${name}`;

    let subsList = [];
    try {
      // 1. Fetch substitutes (same-ingredient replacement ring)
      const responseData = await cocktaildbClient.get('/cocktailRecipe-search/ingredientSubstitutes', {
        params: { ingredient: name }
      });

      if (Array.isArray(responseData)) {
        subsList = responseData;
      } else if (responseData && typeof responseData === 'object') {
        subsList = responseData.payload || responseData.results || responseData.data || [];
      }
    } catch (err) {
      console.warn(`Ingredient substitutes lookup failed for ${name}. Falling back to name matching.`, err.message);
      // Fallback search
      const searchData = await cocktaildbClient.get('/cocktailRecipe-search/ingredientSearch', {
        params: { query: name }
      });
      if (Array.isArray(searchData)) {
        subsList = searchData;
      } else if (searchData && typeof searchData === 'object') {
        subsList = searchData.payload || searchData.results || searchData.data || [];
      }
    }

    if (!Array.isArray(subsList)) {
      subsList = [];
    }

    const nodes = [
      { id: centerId, name, type: 'ingredient', val: 20 }
    ];
    const links = [];

    subsList.forEach(item => {
      const sName = item.Ingredient_Name || item.Ingredient_Substitute || item.name || (typeof item === 'string' ? item : null);
      if (sName && sName.toLowerCase() !== name.toLowerCase()) {
        const nodeId = `i_${sName}`;
        if (!nodes.some(n => n.id === nodeId)) {
          nodes.push({ id: nodeId, name: sName, type: 'ingredient', val: 10 });
        }
        links.push({ source: centerId, target: nodeId });
      }
    });

    return res.json({ nodes, links });
  } catch (error) {
    next(error);
  }
});

// GET /api/network/flavour/:name
router.get('/flavour/:name', (req, res) => {
  // STUB ONLY: Return 501 to enable friendly disabling/stub state in UI
  return res.status(501).json({
    success: false,
    error: 'Flavour compound network is coming soon'
  });
});

export default router;
