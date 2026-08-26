/**
 * TYPESCRIPT CONCEPT: Routing
 *
 * Routes connect HTTP requests to controller methods.
 * We group related routes by resource (users, products, orders).
 *
 * CONCEPT: Type-safe route setup
 * Using Express, we keep routes centralized and easy to discover.
 */
import { Router } from 'express';
/**
 * CONCEPT: Router factory pattern
 * Each resource has its own router created by a function.
 */
export declare function createUserRoutes(): Router;
export declare function createProductRoutes(): Router;
export declare function createOrderRoutes(): Router;
/**
 * CONCEPT: Main router that composes all resource routers
 */
export declare function createRoutes(): Router;
//# sourceMappingURL=index.d.ts.map