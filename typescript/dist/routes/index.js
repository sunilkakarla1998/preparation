"use strict";
/**
 * TYPESCRIPT CONCEPT: Routing
 *
 * Routes connect HTTP requests to controller methods.
 * We group related routes by resource (users, products, orders).
 *
 * CONCEPT: Type-safe route setup
 * Using Express, we keep routes centralized and easy to discover.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUserRoutes = createUserRoutes;
exports.createProductRoutes = createProductRoutes;
exports.createOrderRoutes = createOrderRoutes;
exports.createRoutes = createRoutes;
const express_1 = require("express");
const index_1 = require("@controllers/index");
const index_2 = require("@middleware/index");
/**
 * CONCEPT: Router factory pattern
 * Each resource has its own router created by a function.
 */
function createUserRoutes() {
    const router = (0, express_1.Router)();
    const controller = new index_1.UserController();
    /**
     * CONCEPT: Method chaining for clean route definition
     * Each route specifies:
     *   - HTTP verb (get, post, patch, delete)
     *   - Path
     *   - Middleware (optional, like auth)
     *   - Handler method
     */
    router.get('/', controller.getAll);
    router.get('/:id', controller.getById);
    router.get('/email/:email', controller.getByEmail);
    router.post('/', controller.create);
    router.patch('/:id', index_2.authMiddleware, controller.update);
    router.delete('/:id', index_2.authMiddleware, (0, index_2.requireRole)(['admin']), controller.delete);
    router.post('/:id/promote-admin', index_2.authMiddleware, (0, index_2.requireRole)(['admin']), controller.promoteAdmin);
    return router;
}
function createProductRoutes() {
    const router = (0, express_1.Router)();
    const controller = new index_1.ProductController();
    router.get('/', controller.getAll);
    router.get('/:id', controller.getById);
    router.post('/', index_2.authMiddleware, controller.create);
    router.patch('/:id', index_2.authMiddleware, controller.update);
    router.delete('/:id', index_2.authMiddleware, (0, index_2.requireRole)(['admin']), controller.delete);
    return router;
}
function createOrderRoutes() {
    const router = (0, express_1.Router)();
    const controller = new index_1.OrderController();
    router.get('/', index_2.authMiddleware, controller.getAll);
    router.get('/:id', index_2.authMiddleware, controller.getById);
    router.post('/', index_2.authMiddleware, controller.create);
    router.post('/:id/cancel', index_2.authMiddleware, controller.cancel);
    return router;
}
/**
 * CONCEPT: Main router that composes all resource routers
 */
function createRoutes() {
    const router = (0, express_1.Router)();
    // Mount sub-routers at their prefixes
    router.use('/users', createUserRoutes());
    router.use('/products', createProductRoutes());
    router.use('/orders', createOrderRoutes());
    // Health check endpoint
    router.get('/health', (_req, res) => {
        res.json({ success: true, message: 'Server is running' });
    });
    return router;
}
//# sourceMappingURL=index.js.map