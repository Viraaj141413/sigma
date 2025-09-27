import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { BrowserAutomation } from "./automation";
import { interpretCommand, generateResponse } from "./openai";
import { AuthenticatedUser } from "@shared/schema";

interface AuthenticatedRequest extends Omit<Request, 'user'> {
  user?: AuthenticatedUser;
}

const userSessions = new Map<string, BrowserAutomation>();

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  setupAuth(app);

  // Authentication middleware
  const requireAuth = (req: AuthenticatedRequest, res: any, next: any) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    next();
  };

  // Session management
  app.post("/api/sessions", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const session = await storage.createSession({
        userId: req.user!.id,
      });

      // Initialize browser automation for this session
      const browserAutomation = new BrowserAutomation();
      await browserAutomation.initialize();
      userSessions.set(session.id, browserAutomation);

      res.json(session);
    } catch (error) {
      console.error("Error creating session:", error);
      res.status(500).json({ message: "Failed to create session" });
    }
  });

  app.get("/api/sessions", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const sessions = await storage.getUserSessions(req.user!.id);
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching sessions:", error);
      res.status(500).json({ message: "Failed to fetch sessions" });
    }
  });

  app.get("/api/sessions/:sessionId/messages", requireAuth, async (req, res) => {
    try {
      const messages = await storage.getSessionMessages(req.params.sessionId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Chat and automation
  app.post("/api/sessions/:sessionId/chat", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { sessionId } = req.params;
      const { message } = req.body;

      // Save user message
      await storage.addMessage({
        sessionId,
        role: "user",
        content: message,
      });

      // Get browser automation for this session
      const browserAutomation = userSessions.get(sessionId);
      if (!browserAutomation) {
        return res.status(404).json({ message: "Session not found" });
      }

      // Interpret the command
      const { actions, explanation } = await interpretCommand(message);
      
      // Generate AI response
      const aiResponse = await generateResponse(message, explanation);

      // Save AI response
      await storage.addMessage({
        sessionId,
        role: "assistant",
        content: aiResponse,
        actions: actions,
      });

      res.json({
        message: aiResponse,
        actions,
        explanation,
      });
    } catch (error) {
      console.error("Error processing chat:", error);
      res.status(500).json({ message: "Failed to process message" });
    }
  });

  app.post("/api/sessions/:sessionId/execute", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { sessionId } = req.params;
      const { actions } = req.body;

      const browserAutomation = userSessions.get(sessionId);
      if (!browserAutomation) {
        return res.status(404).json({ message: "Session not found" });
      }

      const results = [];
      for (const action of actions) {
        const result = await browserAutomation.executeAction(action);
        results.push(result);
        
        if (!result.success) {
          break; // Stop on first failure
        }
      }

      // Update session URL
      await storage.updateSession(sessionId, {
        currentUrl: browserAutomation.getCurrentUrl(),
      });

      res.json({ results });
    } catch (error) {
      console.error("Error executing actions:", error);
      res.status(500).json({ message: "Failed to execute actions" });
    }
  });

  app.post("/api/sessions/:sessionId/control", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { sessionId } = req.params;
      const { action } = req.body; // pause, resume, stop

      await storage.updateSession(sessionId, { status: action });
      res.json({ success: true });
    } catch (error) {
      console.error("Error controlling session:", error);
      res.status(500).json({ message: "Failed to control session" });
    }
  });

  const httpServer = createServer(app);

  // WebSocket server for real-time browser preview
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    console.log('WebSocket client connected');
    
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'subscribe' && message.sessionId) {
          const browserAutomation = userSessions.get(message.sessionId);
          if (browserAutomation) {
            // Send initial screenshot
            const screenshot = await browserAutomation.getScreenshot();
            if (screenshot && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'screenshot',
                data: screenshot,
                url: browserAutomation.getCurrentUrl()
              }));
            }
            
            // Store session ID for this connection
            (ws as any).sessionId = message.sessionId;
          }
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });
  });

  // Broadcast screenshots to connected clients
  setInterval(async () => {
    userSessions.forEach(async (browserAutomation, sessionId) => {
      try {
        const screenshot = await browserAutomation.getScreenshot();
        if (screenshot) {
          wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN && 
                (client as any).sessionId === sessionId) {
              client.send(JSON.stringify({
                type: 'screenshot',
                data: screenshot,
                url: browserAutomation.getCurrentUrl()
              }));
            }
          });
        }
      } catch (error) {
        console.error('Screenshot broadcast error:', error);
      }
    });
  }, 2000); // Update every 2 seconds

  // Cleanup inactive sessions
  process.on('SIGINT', async () => {
    userSessions.forEach(async (browserAutomation) => {
      await browserAutomation.cleanup();
    });
    process.exit(0);
  });

  return httpServer;
}
