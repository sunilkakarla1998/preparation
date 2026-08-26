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
/**
 * CONCEPT: Type-safe app configuration
 */
interface AppConfig {
    port: number;
    env: 'development' | 'production' | 'test';
}
/**
 * CONCEPT: Application class
 * Encapsulates all app setup in one place.
 */
export declare class Application {
    private app;
    private config;
    constructor(config: AppConfig);
    /**
     * Initialize middleware (runs before routes).
     * CONCEPT: Middleware ordering matters
     *   1. Parse request body
     *   2. Logging (needs to see all requests)
     *   3. Routes
     *   4. Error handling (runs on errors)
     */
    private setupMiddleware;
    /**
     * Setup all routes.
     */
    private setupRoutes;
    /**
     * Setup error handling (must be last).
     */
    private setupErrorHandling;
    /**
     * Start the server.
     * CONCEPT: Async initialization
     */
    start(): Promise<void>;
}
/**
 * CONCEPT: Factory function to create app
 * Separates app creation from Express bootstrap.
 */
export declare function createApp(): Promise<void>;
export {};
//# sourceMappingURL=app.d.ts.map