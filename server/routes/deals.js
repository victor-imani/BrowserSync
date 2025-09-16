// Deals and promotions API routes
import express from 'express';
import { ScraperService } from '../services/scraper.js';
import { NotificationService } from '../services/notification.js';

const router = express.Router();
const scraperService = new ScraperService();
const notificationService = new NotificationService();

// Get active deals
router.get('/', async (req, res) => {
  try {
    const { 
      location = 'nairobi', 
      category, 
      limit = 20, 
      offset = 0, 
      language = 'en',
      type,
      minSavings
    } = req.query;
    
    const filters = {
      location,
      category,
      limit: Math.min(parseInt(limit), 50),
      offset: parseInt(offset),
      language,
      type, // flash_sale, price_drop, new_deal
      minSavings: minSavings ? parseInt(minSavings) : null
    };
    
    const deals = await scraperService.getActiveDeals(filters);
    
    // Sort deals by relevance and savings
    const sortedDeals = deals.sort((a, b) => {
      // Prioritize flash sales and high savings
      if (a.type === 'flash_sale' && b.type !== 'flash_sale') return -1;
      if (b.type === 'flash_sale' && a.type !== 'flash_sale') return 1;
      return (b.savings || 0) - (a.savings || 0);
    });
    
    res.json({
      success: true,
      data: sortedDeals
    });
    
  } catch (error) {
    console.error('Get deals error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch deals'
    });
  }
});

// Get deal details by ID
router.get('/:dealId', async (req, res) => {
  try {
    const { dealId } = req.params;
    const { language = 'en' } = req.query;
    
    const deal = await scraperService.getDealById(dealId, language);
    
    if (!deal) {
      return res.status(404).json({
        success: false,
        error: 'Deal not found'
      });
    }
    
    res.json({
      success: true,
      data: deal
    });
    
  } catch (error) {
    console.error('Get deal details error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch deal details'
    });
  }
});

// Get trending deals
router.get('/trending', async (req, res) => {
  try {
    const { location = 'nairobi', limit = 10, language = 'en' } = req.query;
    
    const trendingDeals = await scraperService.getTrendingDeals({
      location,
      limit: Math.min(parseInt(limit), 20),
      language
    });
    
    res.json({
      success: true,
      data: trendingDeals
    });
    
  } catch (error) {
    console.error('Get trending deals error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch trending deals'
    });
  }
});

// Get deals by category
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const { location = 'nairobi', limit = 20, offset = 0, language = 'en' } = req.query;
    
    const categoryDeals = await scraperService.getDealsByCategory(category, {
      location,
      limit: Math.min(parseInt(limit), 50),
      offset: parseInt(offset),
      language
    });
    
    res.json({
      success: true,
      data: categoryDeals
    });
    
  } catch (error) {
    console.error('Get category deals error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch category deals'
    });
  }
});

// Create deal alert
router.post('/alerts', async (req, res) => {
  try {
    const {
      productId,
      productName,
      currentPrice,
      targetPrice,
      site,
      userId = 'anonymous',
      email,
      pushToken
    } = req.body;
    
    if (!productId || !productName || !currentPrice || !targetPrice) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }
    
    const alert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      productId,
      productName,
      currentPrice,
      targetPrice,
      site,
      userId,
      email,
      pushToken,
      createdAt: Date.now(),
      isActive: true
    };
    
    await notificationService.createAlert(alert);
    
    res.json({
      success: true,
      data: { alertId: alert.id }
    });
    
  } catch (error) {
    console.error('Create alert error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create alert'
    });
  }
});

// Get user's alerts
router.get('/alerts/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { active = true } = req.query;
    
    const alerts = await notificationService.getUserAlerts(userId, active === 'true');
    
    res.json({
      success: true,
      data: alerts
    });
    
  } catch (error) {
    console.error('Get user alerts error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch alerts'
    });
  }
});

// Delete alert
router.delete('/alerts/:alertId', async (req, res) => {
  try {
    const { alertId } = req.params;
    const { userId } = req.query;
    
    const success = await notificationService.deleteAlert(alertId, userId);
    
    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'Alert not found or unauthorized'
      });
    }
    
    res.json({
      success: true
    });
    
  } catch (error) {
    console.error('Delete alert error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete alert'
    });
  }
});

// Mark deals as read
router.post('/read', async (req, res) => {
  try {
    const { dealIds, userId = 'anonymous' } = req.body;
    
    if (!dealIds || !Array.isArray(dealIds)) {
      return res.status(400).json({
        success: false,
        error: 'Deal IDs array is required'
      });
    }
    
    await notificationService.markDealsAsRead(dealIds, userId);
    
    res.json({
      success: true
    });
    
  } catch (error) {
    console.error('Mark deals as read error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to mark deals as read'
    });
  }
});

// Get deal statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const { location = 'nairobi', days = 7 } = req.query;
    
    const stats = await scraperService.getDealStats({
      location,
      days: parseInt(days)
    });
    
    res.json({
      success: true,
      data: stats
    });
    
  } catch (error) {
    console.error('Get deal stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch deal statistics'
    });
  }
});

// Submit deal feedback
router.post('/:dealId/feedback', async (req, res) => {
  try {
    const { dealId } = req.params;
    const { rating, comment, type, userId = 'anonymous' } = req.body;
    
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        error: 'Valid rating (1-5) is required'
      });
    }
    
    const feedback = {
      dealId,
      rating,
      comment,
      type, // helpful, misleading, expired, etc.
      userId,
      timestamp: Date.now()
    };
    
    await notificationService.submitFeedback(feedback);
    
    res.json({
      success: true
    });
    
  } catch (error) {
    console.error('Submit feedback error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit feedback'
    });
  }
});

export { router as dealsRouter };
