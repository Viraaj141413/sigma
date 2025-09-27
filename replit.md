# Overview

BrowserBot is an AI-powered web automation platform that allows users to control web browsers through natural language commands. The application combines a React frontend with an Express.js backend, using AI to interpret user commands and execute browser automation tasks via Puppeteer. Users can chat with the system to perform web browsing actions like clicking, typing, and navigating, while viewing real-time browser screenshots through a WebSocket connection.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: Radix UI primitives with custom shadcn/ui components
- **Styling**: Tailwind CSS with CSS variables for theming
- **State Management**: TanStack Query for server state, React Context for authentication
- **Routing**: Wouter for client-side routing with protected routes
- **Real-time Updates**: WebSocket connection for live browser preview updates

## Backend Architecture
- **Framework**: Express.js with TypeScript in ESM module format
- **Authentication**: Passport.js with local strategy and express-session
- **Session Storage**: PostgreSQL-backed session store with connect-pg-simple
- **API Design**: RESTful endpoints with JSON responses and error handling middleware
- **WebSocket Server**: ws library for real-time browser preview streaming
- **Browser Automation**: Puppeteer with headless Chrome for executing user commands

## Data Storage
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Connection**: Neon serverless PostgreSQL with connection pooling
- **Schema**: User accounts, automation sessions, chat messages, and session storage tables
- **Migrations**: Drizzle Kit for database schema management and migrations

## Authentication & Authorization
- **Strategy**: Session-based authentication using Passport.js local strategy
- **Password Security**: Custom scrypt-based password hashing with salt
- **Session Management**: Express-session with PostgreSQL store for persistence
- **Route Protection**: Middleware-based authentication checks for API endpoints
- **Frontend Guards**: Protected route components that redirect unauthenticated users

## AI Integration
- **Provider**: OpenRouter API as a proxy to various AI models
- **Primary Model**: Google Gemini 2.5 Flash for command interpretation
- **Command Processing**: Natural language to structured browser actions conversion
- **Response Format**: JSON with action arrays and human-readable explanations
- **Action Types**: Navigate, click, type, scroll, and wait operations with CSS selectors

## Real-time Features
- **Browser Preview**: WebSocket-based screenshot streaming from automation sessions
- **Chat Interface**: Real-time message updates using TanStack Query invalidation
- **Session Management**: Live session status updates and browser state synchronization
- **Error Handling**: Real-time error notifications through toast system

## Development Environment
- **Build System**: Vite with React plugin and TypeScript support
- **Development Server**: Express with Vite middleware for hot module replacement
- **Code Quality**: TypeScript strict mode with path mapping for imports
- **Styling**: PostCSS with Tailwind and Autoprefixer plugins

# External Dependencies

## Database & Storage
- **Neon PostgreSQL**: Serverless PostgreSQL database with WebSocket support
- **Drizzle ORM**: Type-safe database queries and schema management
- **connect-pg-simple**: PostgreSQL session store for express-session

## AI & Automation
- **OpenRouter API**: AI model access proxy requiring OPENROUTER_API_KEY
- **Puppeteer**: Headless Chrome automation with extensive launch arguments for stability
- **OpenAI SDK**: Client library for OpenRouter API communication

## Authentication & Security
- **Passport.js**: Authentication middleware with local strategy
- **bcrypt**: Password hashing library for user credential security
- **express-session**: Session management with PostgreSQL persistence

## Frontend Libraries
- **React**: UI framework with hooks and context for state management
- **TanStack Query**: Server state management and caching
- **Radix UI**: Primitive components for accessibility and design system
- **Tailwind CSS**: Utility-first CSS framework with custom design tokens
- **Wouter**: Lightweight client-side routing

## Development Tools
- **Vite**: Build tool with React plugin and development server
- **TypeScript**: Type safety across frontend, backend, and shared schemas
- **Replit Plugins**: Development banner, cartographer, and error modal for Replit environment