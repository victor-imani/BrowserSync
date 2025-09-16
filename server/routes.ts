import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { comparisonRouter } from "./routes/comparison";
import { dealsRouter } from "./routes/deals";

export async function registerRoutes(app: Express): Promise<Server> {
  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      service: "Kenya Deal Compass API"
    });
  });

  // Simple ping endpoint for connectivity check
  app.head("/api/ping", (req, res) => {
    res.status(200).end();
  });

  // Mount comparison routes
  app.use("/api", comparisonRouter);

  // Mount deals routes  
  app.use("/api/deals", dealsRouter);

  // Analytics endpoint (if enabled)
  app.post("/api/analytics", (req, res) => {
    try {
      const { event, properties, timestamp, sessionId } = req.body;
      
      // In production, this would send to analytics service
      console.log("Analytics event:", { event, properties, timestamp, sessionId });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Analytics error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to record analytics" 
      });
    }
  });

  // Feedback endpoint
  app.post("/api/feedback", (req, res) => {
    try {
      const { type, message, rating, productUrl, userAgent } = req.body;
      
      if (!type || !message) {
        return res.status(400).json({
          success: false,
          error: "Type and message are required"
        });
      }
      
      const feedback = {
        id: `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type,
        message,
        rating,
        productUrl,
        userAgent,
        timestamp: Date.now()
      };
      
      // In production, this would save to database
      console.log("Feedback received:", feedback);
      
      res.json({ 
        success: true,
        data: { feedbackId: feedback.id }
      });
    } catch (error) {
      console.error("Feedback error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to submit feedback" 
      });
    }
  });

  // Status endpoint for site monitoring
  app.get("/api/status", (req, res) => {
    const status = {
      api: "operational",
      scraper: "operational", 
      notifications: "operational",
      sites: {
        "jumia.co.ke": "operational",
        "kilimall.co.ke": "operational", 
        "masoko.com": "operational"
      },
      lastUpdated: new Date().toISOString()
    };
    
    res.json({
      success: true,
      data: status
    });
  });

  // Error handling middleware
  app.use("/api/*", (err: any, req: any, res: any, next: any) => {
    console.error("API Error:", err);
    
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    
    res.status(status).json({
      success: false,
      error: message,
      ...(process.env.NODE_ENV === "development" && { stack: err.stack })
    });
  });

  // 404 handler for API routes
  app.use("/api/*", (req, res) => {
    res.status(404).json({
      success: false,
      error: "API endpoint not found"
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}
