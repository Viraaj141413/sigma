import { users, automationSessions, chatMessages, type User, type InsertUser, type AutomationSession, type ChatMessage, type InsertSession, type InsertMessage } from "@shared/schema";
import session from "express-session";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createSession(sessionData: InsertSession): Promise<AutomationSession>;
  getSession(sessionId: string): Promise<AutomationSession | undefined>;
  getUserSessions(userId: string): Promise<AutomationSession[]>;
  updateSession(sessionId: string, updates: Partial<AutomationSession>): Promise<void>;
  addMessage(message: InsertMessage): Promise<ChatMessage>;
  getSessionMessages(sessionId: string): Promise<ChatMessage[]>;
  sessionStore: session.Store;
}
export class InMemoryStorage implements IStorage {
  sessionStore: session.Store;
  private users: Map<string, User> = new Map();
  private sessions: Map<string, AutomationSession> = new Map();
  private messages: Map<string, ChatMessage[]> = new Map();

  constructor() {
    this.sessionStore = new session.MemoryStore();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    for (const u of Array.from(this.users.values())) {
      if (u.username === username) return u;
    }
    return undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    for (const u of Array.from(this.users.values())) {
      if (u.email === email) return u;
    }
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // generate an id compatible with schema default
    const id = (globalThis as any).crypto?.randomUUID?.() || Date.now().toString();
    const now = new Date();
    const user: User = {
      id,
      username: insertUser.username,
      email: insertUser.email,
      password: insertUser.password,
      firstName: insertUser.firstName || null,
      lastName: insertUser.lastName || null,
      termsAccepted: !!insertUser.termsAccepted,
      createdAt: now,
      updatedAt: now,
    } as unknown as User;
    this.users.set(id, user);
    return user;
  }

  async createSession(sessionData: InsertSession): Promise<AutomationSession> {
    const id = (globalThis as any).crypto?.randomUUID?.() || Date.now().toString();
    const now = new Date();
    const sessionObj: AutomationSession = {
      id,
      userId: sessionData.userId,
      currentUrl: sessionData.currentUrl || "https://www.google.com",
      status: sessionData.status || "active",
      createdAt: now,
      updatedAt: now,
    } as unknown as AutomationSession;
    this.sessions.set(id, sessionObj);
    return sessionObj;
  }

  async getSession(sessionId: string): Promise<AutomationSession | undefined> {
    return this.sessions.get(sessionId);
  }

  async getUserSessions(userId: string): Promise<AutomationSession[]> {
    const out: AutomationSession[] = [];
    for (const s of Array.from(this.sessions.values())) {
      if (s.userId === userId) out.push(s);
    }
    return out;
  }

  async updateSession(sessionId: string, updates: Partial<AutomationSession>): Promise<void> {
    const s = this.sessions.get(sessionId);
    if (!s) return;
    const updated = { ...s, ...updates, updatedAt: new Date() } as AutomationSession;
    this.sessions.set(sessionId, updated);
  }

  async addMessage(message: InsertMessage): Promise<ChatMessage> {
    const id = (globalThis as any).crypto?.randomUUID?.() || Date.now().toString();
    const chatMessage: ChatMessage = {
      id,
      sessionId: message.sessionId,
      role: message.role,
      content: message.content,
      actions: message.actions || null,
      createdAt: new Date(),
    } as unknown as ChatMessage;
    const arr = this.messages.get(message.sessionId) || [];
    arr.push(chatMessage);
    this.messages.set(message.sessionId, arr);
    return chatMessage;
  }

  async getSessionMessages(sessionId: string): Promise<ChatMessage[]> {
    return (this.messages.get(sessionId) || []).slice().sort((a, b) => {
      const ta = a.createdAt ? +a.createdAt : 0;
      const tb = b.createdAt ? +b.createdAt : 0;
      return ta - tb;
    });
  }
}

export const storage = new InMemoryStorage();
