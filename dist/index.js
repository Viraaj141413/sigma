var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/index.ts
import express2 from "express";

// server/routes.ts
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  automationSessions: () => automationSessions,
  chatMessages: () => chatMessages,
  insertMessageSchema: () => insertMessageSchema,
  insertSessionSchema: () => insertSessionSchema,
  insertUserSchema: () => insertUserSchema,
  loginSchema: () => loginSchema,
  sessions: () => sessions,
  users: () => users
});
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  termsAccepted: boolean("terms_accepted").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var automationSessions = pgTable("automation_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  currentUrl: text("current_url").default("https://www.google.com"),
  status: text("status").default("active"),
  // active, paused, stopped
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").references(() => automationSessions.id).notNull(),
  role: text("role").notNull(),
  // user, assistant
  content: text("content").notNull(),
  actions: jsonb("actions"),
  // array of automation actions performed
  createdAt: timestamp("created_at").defaultNow()
});
var sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull()
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);
var insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  password: true,
  firstName: true,
  lastName: true,
  termsAccepted: true
});
var loginSchema = createInsertSchema(users).pick({
  username: true,
  password: true
});
var insertSessionSchema = createInsertSchema(automationSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});
var insertMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true
});

// server/db.ts
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
neonConfig.webSocketConstructor = ws;
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?"
  );
}
var pool = new Pool({ connectionString: process.env.DATABASE_URL });
var db = drizzle({ client: pool, schema: schema_exports });

// server/storage.ts
import { eq } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
var PostgresSessionStore = connectPg(session);
var DatabaseStorage = class {
  sessionStore;
  constructor() {
    this.sessionStore = new PostgresSessionStore({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: false,
      tableName: "sessions"
    });
  }
  async getUser(id) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || void 0;
  }
  async getUserByUsername(username) {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || void 0;
  }
  async getUserByEmail(email) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || void 0;
  }
  async createUser(insertUser) {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
  async createSession(sessionData) {
    const [session3] = await db.insert(automationSessions).values(sessionData).returning();
    return session3;
  }
  async getSession(sessionId) {
    const [session3] = await db.select().from(automationSessions).where(eq(automationSessions.id, sessionId));
    return session3 || void 0;
  }
  async getUserSessions(userId) {
    return await db.select().from(automationSessions).where(eq(automationSessions.userId, userId));
  }
  async updateSession(sessionId, updates) {
    await db.update(automationSessions).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(automationSessions.id, sessionId));
  }
  async addMessage(message) {
    const [chatMessage] = await db.insert(chatMessages).values(message).returning();
    return chatMessage;
  }
  async getSessionMessages(sessionId) {
    return await db.select().from(chatMessages).where(eq(chatMessages.sessionId, sessionId)).orderBy(chatMessages.createdAt);
  }
};
var storage = new DatabaseStorage();

// server/auth.ts
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session2 from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { z } from "zod";
var scryptAsync = promisify(scrypt);
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const buf = await scryptAsync(password, salt, 64);
  return `${buf.toString("hex")}.${salt}`;
}
async function comparePasswords(supplied, stored) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = await scryptAsync(supplied, salt, 64);
  return timingSafeEqual(hashedBuf, suppliedBuf);
}
function setupAuth(app2) {
  const sessionSettings = {
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1e3
      // 7 days
    }
  };
  app2.set("trust proxy", 1);
  app2.use(session2(sessionSettings));
  app2.use(passport.initialize());
  app2.use(passport.session());
  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user || !await comparePasswords(password, user.password)) {
          return done(null, false);
        }
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    })
  );
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });
  app2.post("/api/register", async (req, res, next) => {
    try {
      const validatedData = insertUserSchema.parse(req.body);
      if (!validatedData.termsAccepted) {
        return res.status(400).json({ message: "Terms of service must be accepted" });
      }
      const existingUser = await storage.getUserByUsername(validatedData.username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }
      const existingEmail = await storage.getUserByEmail(validatedData.email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already exists" });
      }
      const user = await storage.createUser({
        ...validatedData,
        password: await hashPassword(validatedData.password)
      });
      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(user);
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      next(error);
    }
  });
  app2.post("/api/login", (req, res, next) => {
    try {
      const validatedData = loginSchema.parse(req.body);
      passport.authenticate("local", (err, user) => {
        if (err) return next(err);
        if (!user) return res.status(401).json({ message: "Invalid credentials" });
        req.login(user, (loginErr) => {
          if (loginErr) return next(loginErr);
          res.status(200).json(user);
        });
      })(req, res, next);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      next(error);
    }
  });
  app2.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });
  app2.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });
}

// server/automation.ts
import puppeteer from "puppeteer";
var BrowserAutomation = class {
  browser = null;
  page = null;
  currentUrl = "https://www.google.com";
  async initialize() {
    this.browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--disable-gpu",
        "--window-size=1366,768"
      ]
    });
    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1366, height: 768 });
    await this.page.goto(this.currentUrl);
  }
  async executeAction(action) {
    if (!this.page) {
      return { success: false, message: "Browser not initialized" };
    }
    try {
      switch (action.type) {
        case "navigate":
          await this.page.goto(action.target, { waitUntil: "networkidle2" });
          this.currentUrl = action.target;
          break;
        case "click":
          if (action.target.startsWith("http")) {
            await this.page.goto(action.target, { waitUntil: "networkidle2" });
            this.currentUrl = action.target;
          } else {
            await this.page.waitForSelector(action.target, { timeout: 5e3 });
            await this.page.click(action.target);
          }
          break;
        case "type":
          if (action.target && action.value) {
            await this.page.waitForSelector(action.target, { timeout: 5e3 });
            await this.page.type(action.target, action.value);
          }
          break;
        case "scroll":
          const direction = action.target || "down";
          await this.page.evaluate((dir) => {
            if (dir === "down") {
              window.scrollBy(0, window.innerHeight);
            } else if (dir === "up") {
              window.scrollBy(0, -window.innerHeight);
            }
          }, direction);
          break;
        case "wait":
          if (action.target && !isNaN(Number(action.target))) {
            await this.page.evaluate(async (delay) => {
              return new Promise((resolve) => setTimeout(resolve, delay));
            }, Number(action.target));
          } else if (action.target) {
            await this.page.waitForSelector(action.target, { timeout: 1e4 });
          }
          break;
        default:
          return { success: false, message: `Unknown action type: ${action.type}` };
      }
      const screenshot = await this.page.screenshot({
        encoding: "base64",
        fullPage: false
      });
      this.currentUrl = this.page.url();
      return {
        success: true,
        message: `Successfully executed: ${action.description}`,
        screenshot
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to execute ${action.description}: ${error instanceof Error ? error.message : "Unknown error"}`
      };
    }
  }
  async getScreenshot() {
    if (!this.page) return null;
    try {
      return await this.page.screenshot({
        encoding: "base64",
        fullPage: false
      });
    } catch (error) {
      console.error("Screenshot error:", error);
      return null;
    }
  }
  getCurrentUrl() {
    return this.currentUrl;
  }
  async cleanup() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }
};

// server/openai.ts
import OpenAI from "openai";
var openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key"
});
async function interpretCommand(command) {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: `You are a browser automation assistant. Convert natural language commands into browser automation steps.
          
          Respond with JSON in this format:
          {
            "actions": [
              {
                "type": "click|type|navigate|scroll|wait",
                "target": "CSS selector or description",
                "value": "text to type (for type actions)",
                "description": "Human readable description"
              }
            ],
            "explanation": "Brief explanation of what will be done"
          }
          
          Available action types:
          - navigate: Go to a URL (target should be the URL)
          - click: Click an element (target should be CSS selector or description)
          - type: Type text (target is element selector, value is text)
          - scroll: Scroll page (target can be direction like "down")
          - wait: Wait for element or time (target is selector or time)
          
          Examples:
          "Go to Google" -> navigate to https://www.google.com
          "Search for laptops" -> click search box, type "laptops", press enter
          "Order coffee from Starbucks" -> navigate to starbucks.com, find coffee section, etc.`
        },
        {
          role: "user",
          content: command
        }
      ],
      response_format: { type: "json_object" }
    });
    const result = JSON.parse(response.choices[0].message.content);
    return {
      actions: result.actions || [],
      explanation: result.explanation || "I'll help you with that request."
    };
  } catch (error) {
    console.error("OpenAI API error:", error);
    return {
      actions: [],
      explanation: "I'm having trouble understanding that command. Please try rephrasing it."
    };
  }
}
async function generateResponse(userMessage, context = "") {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: `You are BrowserBot, a helpful AI assistant that automates web browsing tasks. You speak in a friendly, professional tone and explain what you're doing step by step. Keep responses concise but informative.
          
          Context: ${context}`
        },
        {
          role: "user",
          content: userMessage
        }
      ]
    });
    return response.choices[0].message.content || "I'm here to help you automate web tasks!";
  } catch (error) {
    console.error("OpenAI API error:", error);
    return "I'm having trouble processing your request right now. Please try again.";
  }
}

// server/routes.ts
var userSessions = /* @__PURE__ */ new Map();
async function registerRoutes(app2) {
  setupAuth(app2);
  const requireAuth = (req, res, next) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    next();
  };
  app2.post("/api/sessions", requireAuth, async (req, res) => {
    try {
      const session3 = await storage.createSession({
        userId: req.user.id
      });
      const browserAutomation = new BrowserAutomation();
      await browserAutomation.initialize();
      userSessions.set(session3.id, browserAutomation);
      res.json(session3);
    } catch (error) {
      console.error("Error creating session:", error);
      res.status(500).json({ message: "Failed to create session" });
    }
  });
  app2.get("/api/sessions", requireAuth, async (req, res) => {
    try {
      const sessions2 = await storage.getUserSessions(req.user.id);
      res.json(sessions2);
    } catch (error) {
      console.error("Error fetching sessions:", error);
      res.status(500).json({ message: "Failed to fetch sessions" });
    }
  });
  app2.get("/api/sessions/:sessionId/messages", requireAuth, async (req, res) => {
    try {
      const messages = await storage.getSessionMessages(req.params.sessionId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });
  app2.post("/api/sessions/:sessionId/chat", requireAuth, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { message } = req.body;
      await storage.addMessage({
        sessionId,
        role: "user",
        content: message
      });
      const browserAutomation = userSessions.get(sessionId);
      if (!browserAutomation) {
        return res.status(404).json({ message: "Session not found" });
      }
      const { actions, explanation } = await interpretCommand(message);
      const aiResponse = await generateResponse(message, explanation);
      await storage.addMessage({
        sessionId,
        role: "assistant",
        content: aiResponse,
        actions
      });
      res.json({
        message: aiResponse,
        actions,
        explanation
      });
    } catch (error) {
      console.error("Error processing chat:", error);
      res.status(500).json({ message: "Failed to process message" });
    }
  });
  app2.post("/api/sessions/:sessionId/execute", requireAuth, async (req, res) => {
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
          break;
        }
      }
      await storage.updateSession(sessionId, {
        currentUrl: browserAutomation.getCurrentUrl()
      });
      res.json({ results });
    } catch (error) {
      console.error("Error executing actions:", error);
      res.status(500).json({ message: "Failed to execute actions" });
    }
  });
  app2.post("/api/sessions/:sessionId/control", requireAuth, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { action } = req.body;
      await storage.updateSession(sessionId, { status: action });
      res.json({ success: true });
    } catch (error) {
      console.error("Error controlling session:", error);
      res.status(500).json({ message: "Failed to control session" });
    }
  });
  const httpServer = createServer(app2);
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  wss.on("connection", (ws2, req) => {
    console.log("WebSocket client connected");
    ws2.on("message", async (data) => {
      try {
        const message = JSON.parse(data.toString());
        if (message.type === "subscribe" && message.sessionId) {
          const browserAutomation = userSessions.get(message.sessionId);
          if (browserAutomation) {
            const screenshot = await browserAutomation.getScreenshot();
            if (screenshot && ws2.readyState === WebSocket.OPEN) {
              ws2.send(JSON.stringify({
                type: "screenshot",
                data: screenshot,
                url: browserAutomation.getCurrentUrl()
              }));
            }
            ws2.sessionId = message.sessionId;
          }
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    });
    ws2.on("close", () => {
      console.log("WebSocket client disconnected");
    });
  });
  setInterval(async () => {
    userSessions.forEach(async (browserAutomation, sessionId) => {
      try {
        const screenshot = await browserAutomation.getScreenshot();
        if (screenshot) {
          wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN && client.sessionId === sessionId) {
              client.send(JSON.stringify({
                type: "screenshot",
                data: screenshot,
                url: browserAutomation.getCurrentUrl()
              }));
            }
          });
        }
      } catch (error) {
        console.error("Screenshot broadcast error:", error);
      }
    });
  }, 2e3);
  process.on("SIGINT", async () => {
    userSessions.forEach(async (browserAutomation) => {
      await browserAutomation.cleanup();
    });
    process.exit(0);
  });
  return httpServer;
}

// server/vite.ts
import express from "express";
import fs from "fs";
import path2 from "path";
import { createServer as createViteServer, createLogger } from "vite";

// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
var vite_config_default = defineConfig({
  plugins: [
    react(),
    runtimeErrorOverlay(),
    ...process.env.NODE_ENV !== "production" && process.env.REPL_ID !== void 0 ? [
      await import("@replit/vite-plugin-cartographer").then(
        (m) => m.cartographer()
      ),
      await import("@replit/vite-plugin-dev-banner").then(
        (m) => m.devBanner()
      )
    ] : []
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"]
    }
  }
});

// server/vite.ts
import { nanoid } from "nanoid";
var viteLogger = createLogger();
function log(message, source = "express") {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}
async function setupVite(app2, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      }
    },
    server: serverOptions,
    appType: "custom"
  });
  app2.use(vite.middlewares);
  app2.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html"
      );
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app2) {
  const distPath = path2.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app2.use(express.static(distPath));
  app2.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/index.ts
var app = express2();
app.use(express2.json());
app.use(express2.urlencoded({ extended: false }));
app.use((req, res, next) => {
  const start = Date.now();
  const path3 = req.path;
  let capturedJsonResponse = void 0;
  const originalResJson = res.json;
  res.json = function(bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path3.startsWith("/api")) {
      let logLine = `${req.method} ${path3} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    }
  });
  next();
});
(async () => {
  const server = await registerRoutes(app);
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({ message });
    throw err;
  });
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true
  }, () => {
    log(`serving on port ${port}`);
  });
})();
