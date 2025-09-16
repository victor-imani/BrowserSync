// Price comparison API routes
import express from 'express';
import { ScraperService } from '../services/scraper.js';

const router = express.Router();
const scraperService = new ScraperService();

// Detect product from URL and extract basic info
router.post('/detect', async (req, res) => {
  try {
    const { url, title, price, image, site } = req.body;
    
    if (!url || !site) {
      return res.status(400).json({
        success: false,
        error: 'URL and site are required'
      });
    }
    
    // Extract product identifier and clean data
    const productData = await scraperService.extractProductData(url, site);
    
    if (!productData) {
      return res.status(404).json({
        success: false,
        error: 'Could not extract product data'
      });
    }
    
    res.json({
      success: true,
      data: {
        id: productData.id,
        title: productData.title || title,
        price: productData.price || price,
        image: productData.image || image,
        site,
        url,
        category: productData.category,
        brand: productData.brand,
        model: productData.model,
        specifications: productData.specifications,
        extractedAt: Date.now()
      }
    });
    
  } catch (error) {
    console.error('Product detection error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Compare prices across platforms
router.post('/compare', async (req, res) => {
  try {
    const { product, location = 'nairobi', paymentMethods = ['mpesa'], minimumSavings = 0 } = req.body;
    
    if (!product || !product.title) {
      return res.status(400).json({
        success: false,
        error: 'Product data is required'
      });
    }
    
    // Search for similar products across platforms
    const alternatives = await scraperService.findAlternatives(product, {
      location,
      paymentMethods,
      minimumSavings
    });
    
    // Sort by price (best deals first)
    alternatives.sort((a, b) => a.price - b.price);
    
    // Calculate savings and add features
    const enrichedAlternatives = alternatives.map(alt => ({
      ...alt,
      savings: product.price - alt.price,
      savingsPercent: Math.round(((product.price - alt.price) / product.price) * 100),
      features: generateFeatures(alt, paymentMethods, location)
    }));
    
    res.json({
      success: true,
      data: {
        currentPrice: product.price,
        currentSite: product.site,
        alternatives: enrichedAlternatives,
        comparedAt: Date.now(),
        location,
        paymentMethods
      }
    });
    
  } catch (error) {
    console.error('Price comparison error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to compare prices'
    });
  }
});

// Get current price for a specific product
router.get('/current', async (req, res) => {
  try {
    const { site, productId } = req.query;
    
    if (!site || !productId) {
      return res.status(400).json({
        success: false,
        error: 'Site and product ID are required'
      });
    }
    
    const currentPrice = await scraperService.getCurrentPrice(site, productId);
    
    if (currentPrice === null) {
      return res.status(404).json({
        success: false,
        error: 'Product not found or price unavailable'
      });
    }
    
    res.json({
      success: true,
      data: {
        price: currentPrice,
        site,
        productId,
        timestamp: Date.now()
      }
    });
    
  } catch (error) {
    console.error('Current price fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch current price'
    });
  }
});

// Search products across platforms
router.get('/search', async (req, res) => {
  try {
    const { 
      q: query, 
      category, 
      minPrice, 
      maxPrice, 
      location = 'nairobi',
      paymentMethods = 'mpesa',
      limit = 20,
      offset = 0
    } = req.query;
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required'
      });
    }
    
    const searchParams = {
      query: query.trim(),
      category,
      minPrice: minPrice ? parseInt(minPrice) : null,
      maxPrice: maxPrice ? parseInt(maxPrice) : null,
      location,
      paymentMethods: paymentMethods.split(','),
      limit: Math.min(parseInt(limit), 50),
      offset: parseInt(offset)
    };
    
    const results = await scraperService.searchProducts(searchParams);
    
    res.json({
      success: true,
      data: {
        results,
        query: searchParams.query,
        total: results.length,
        limit: searchParams.limit,
        offset: searchParams.offset
      }
    });
    
  } catch (error) {
    console.error('Product search error:', error);
    res.status(500).json({
      success: false,
      error: 'Search failed'
    });
  }
});

// Get product price history
router.get('/history', async (req, res) => {
  try {
    const { productId, site, days = 30 } = req.query;
    
    if (!productId || !site) {
      return res.status(400).json({
        success: false,
        error: 'Product ID and site are required'
      });
    }
    
    const history = await scraperService.getPriceHistory(productId, site, parseInt(days));
    
    res.json({
      success: true,
      data: {
        productId,
        site,
        history,
        days: parseInt(days)
      }
    });
    
  } catch (error) {
    console.error('Price history error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch price history'
    });
  }
});

// Helper function to generate product features
function generateFeatures(product, paymentMethods, location) {
  const features = [];
  
  // Payment method availability
  if (product.paymentMethods) {
    if (product.paymentMethods.includes('mpesa') && paymentMethods.includes('mpesa')) {
      features.push('M-Pesa Available');
    }
    if (product.paymentMethods.includes('airtel') && paymentMethods.includes('airtel')) {
      features.push('Airtel Money Available');
    }
    if (product.paymentMethods.includes('card')) {
      features.push('Card Payment');
    }
  }
  
  // Delivery information
  if (product.delivery) {
    if (product.delivery.free) {
      features.push('Free Delivery');
    }
    if (product.delivery.locations && product.delivery.locations.includes(location)) {
      features.push(`${location.charAt(0).toUpperCase() + location.slice(1)} Delivery`);
    }
  }
  
  // Stock status
  if (product.stock) {
    if (product.stock.level === 'low') {
      features.push('Limited Stock');
    } else if (product.stock.level === 'high') {
      features.push('In Stock');
    }
  }
  
  // Special offers
  if (product.offers) {
    if (product.offers.discount) {
      features.push(`${product.offers.discount}% Off`);
    }
    if (product.offers.flashSale) {
      features.push('Flash Sale');
    }
  }
  
  return features;
}

export { router as comparisonRouter };
