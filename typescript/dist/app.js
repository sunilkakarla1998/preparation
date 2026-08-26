"use strict";
/**
 * TYPESCRIPT CONCEPT: Main application entry point
 *
 * This file bootstraps the Express server with:
 *   - TypeScript type safety throughout
 *   - Global middleware setup
 *   - Route registration
 *   - Error handling
 *   - Graceful shutdown
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Application = void 0;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const index_1 = require("@/routes/index");
const index_2 = require("@middleware/index");
/**
 * CONCEPT: Application class
 * Encapsulates all app setup in one place.
 */
class Application {
    constructor(config) {
        this.app = (0, express_1.default)();
        this.config = config;
    }
    /**
     * Initialize middleware (runs before routes).
     * CONCEPT: Middleware ordering matters
     *   1. Parse request body
     *   2. Logging (needs to see all requests)
     *   3. Routes
     *   4. Error handling (runs on errors)
     */
    setupMiddleware() {
        // Parse JSON request bodies
        this.app.use(express_1.default.json());
        // Logging middleware
        this.app.use((0, index_2.createLoggingMiddleware)());
        // CORS (in real app, configure properly)
        this.app.use((_req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
            res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
            next();
        });
    }
    /**
     * Setup all routes.
     */
    setupRoutes() {
        const apiRouter = express_1.default.Router();
        apiRouter.use('/api/v1', (0, index_1.createRoutes)());
        this.app.use(apiRouter);
        // 404 handler for undefined routes
        this.app.use((req, res) => {
            res.status(404).json({
                success: false,
                error: `Route not found: ${req.method} ${req.path}`,
            });
        });
    }
    /**
     * Setup error handling (must be last).
     */
    setupErrorHandling() {
        this.app.use((0, index_2.createErrorHandlerMiddleware)());
    }
    /**
     * Start the server.
     * CONCEPT: Async initialization
     */
    async start() {
        this.setupMiddleware();
        this.setupRoutes();
        this.setupErrorHandling();
        return new Promise((resolve) => {
            this.app.listen(this.config.port, () => {
                const env = this.config.env;
                console.log(`
╔══════════════════════════════════════╗
║ 🚀 TypeScript Backend Server         ║
╠══════════════════════════════════════╣
║ Environment: ${env.padEnd(20)} ║
║ Port: ${String(this.config.port).padEnd(24)} ║
║ URL: http://localhost:${this.config.port}                ║
╠══════════════════════════════════════╣
║ Endpoints:                           ║
║   GET    /api/v1/health              ║
║   GET    /api/v1/users               ║
║   POST   /api/v1/users               ║
║   GET    /api/v1/products            ║
║   POST   /api/v1/products            ║
║   GET    /api/v1/orders              ║
║   POST   /api/v1/orders              ║
╚══════════════════════════════════════╝
        `);
                resolve();
            });
        });
    }
}
exports.Application = Application;
/**
 * CONCEPT: Factory function to create app
 * Separates app creation from Express bootstrap.
 */
async function createApp() {
    const config = {
        port: parseInt(process.env.PORT || '3000', 10),
        env: (process.env.NODE_ENV || 'development'),
    };
    const app = new Application(config);
    await app.start();
    /**
     * CONCEPT: Graceful shutdown
     * When process receives SIGTERM or SIGINT, clean up properly.
     */
    process.on('SIGTERM', () => {
        console.log('SIGTERM received, shutting down gracefully...');
        process.exit(0);
    });
    process.on('SIGINT', () => {
        console.log('SIGINT received, shutting down gracefully...');
        process.exit(0);
    });
}
//# sourceMappingURL=app.js.map