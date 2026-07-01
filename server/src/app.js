import express from 'express';
import cors from 'cors';
import normalizeResponse from './middleware/normalizeResponse.js';
import errorHandler from './middleware/errorHandler.js';

import cocktailsRouter from './routes/cocktails.js';
import searchRouter from './routes/search.js';
import nutritionRouter from './routes/nutrition.js';
import networkRouter from './routes/network.js';
import imagesRouter from './routes/images.js';
import metaRouter from './routes/meta.js';
import ingredientsRouter from './routes/ingredients.js';

const app = express();

// Standard middleware
app.use(cors());
app.use(express.json());

// Normalization middleware (runs on all JSON responses)
app.use(normalizeResponse);

// Routing Mount Points

// 1. Cocktails routing (/api/cocktails/of-the-day, /api/cocktails/top-rated)
app.use('/api/cocktails', cocktailsRouter);

// 2. Autocomplete suggestions (/api/cocktails/suggest -> searchRouter's /suggest)
app.use('/api/cocktails/suggest', (req, res, next) => {
  req.url = '/suggest';
  searchRouter(req, res, next);
});

// 3. Search routing (/api/cocktails/search/title, /api/cocktails/search/ingredients, /api/cocktails/search/flavour-compound)
app.use('/api/cocktails/search', searchRouter);

// 4. Nutrition routing (/api/cocktails/search/nutrition -> nutritionRouter's /)
app.use('/api/cocktails/search/nutrition', nutritionRouter);

// 5. Nutrition search-all routing (/api/cocktails/search/nutrition-all -> nutritionRouter's /nutrition-all)
app.use('/api/cocktails/search/nutrition-all', (req, res, next) => {
  req.url = '/nutrition-all';
  nutritionRouter(req, res, next);
});

// 6. Network routing (/api/network/cocktail/:id, /api/network/ingredient/:name, /api/network/flavour/:name)
app.use('/api/network', networkRouter);

// 7. Images proxy routing (/api/images/:imageId)
app.use('/api/images', imagesRouter);

// 8. Meta routing (/api/features)
app.use('/api', metaRouter);

// 10. Ingredients routing (/api/ingredients/frequency, /api/ingredients/search)
app.use('/api/ingredients', ingredientsRouter);

// 9. Nutrition range metadata routing (/api/meta/nutrition-ranges -> metaRouter's /nutrition-ranges)
app.use('/api/meta/nutrition-ranges', (req, res, next) => {
  req.url = '/nutrition-ranges';
  metaRouter(req, res, next);
});

// Centralized error handler (must be registered last)
app.use(errorHandler);

export default app;
