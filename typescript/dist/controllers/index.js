"use strict";
/**
 * TYPESCRIPT CONCEPT: Controllers
 *
 * Controllers handle HTTP requests and responses.
 * They are thin — they delegate to services for business logic.
 *
 * Key pattern: Controllers receive services via DI container,
 * handle input/output, and let the service layer do the real work.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderController = exports.ProductController = exports.UserController = exports.BaseController = void 0;
const container_1 = require("@services/container");
/**
 * CONCEPT: Base controller with common response methods
 * All controllers extend this for consistent response formatting.
 */
class BaseController {
    constructor() {
        /**
         * CONCEPT: Async route handler wrapper
         * Catches errors and sends error response automatically.
         */
        this.asyncHandler = (fn) => {
            return async (req, res) => {
                try {
                    await fn(req, res);
                }
                catch (err) {
                    const message = err instanceof Error ? err.message : 'Internal server error';
                    this.sendError(res, message, 500);
                }
            };
        };
    }
    /**
     * Send a successful JSON response.
     * CONCEPT: Generic method for type-safe responses
     */
    sendSuccess(res, data, statusCode = 200) {
        const response = {
            success: true,
            data,
        };
        return res.status(statusCode).json(response);
    }
    /**
     * Send an error response.
     */
    sendError(res, error, statusCode = 400) {
        const response = {
            success: false,
            error,
        };
        return res.status(statusCode).json(response);
    }
}
exports.BaseController = BaseController;
/**
 * CONCEPT: User controller
 * Handles all user-related routes.
 */
class UserController extends BaseController {
    constructor() {
        super();
        /**
         * GET /users
         * Returns all users.
         */
        this.getAll = this.asyncHandler(async (_req, res) => {
            const users = await this.userService.getAll();
            const paginated = {
                items: users,
                total: users.length,
                page: 1,
                pageSize: users.length,
                hasMore: false,
            };
            this.sendSuccess(res, paginated);
        });
        /**
         * GET /users/:id
         * Returns a single user by ID.
         * CONCEPT: Path parameter extraction
         */
        this.getById = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.userService.getById(id);
            if (!result.ok) {
                return this.sendError(res, result.error, 404);
            }
            return this.sendSuccess(res, result.value);
        });
        /**
         * GET /users/email/:email
         * Find user by email.
         */
        this.getByEmail = this.asyncHandler(async (req, res) => {
            const { email } = req.params;
            const result = await this.userService.findByEmail(email);
            if (!result.ok) {
                return this.sendError(res, result.error, 404);
            }
            return this.sendSuccess(res, result.value);
        });
        /**
         * POST /users
         * Create a new user.
         * CONCEPT: Request body validation and error handling
         */
        this.create = this.asyncHandler(async (req, res) => {
            const result = await this.userService.create(req.body);
            if (!result.ok) {
                return this.sendError(res, result.error.message, 400);
            }
            return this.sendSuccess(res, result.value, 201);
        });
        /**
         * PATCH /users/:id
         * Update user by ID.
         */
        this.update = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.userService.update(id, req.body);
            if (!result.ok) {
                const message = result.error instanceof Error ? result.error.message : String(result.error);
                return this.sendError(res, message, 400);
            }
            return this.sendSuccess(res, result.value);
        });
        /**
         * DELETE /users/:id
         * Delete user by ID.
         */
        this.delete = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.userService.delete(id);
            if (!result.ok) {
                return this.sendError(res, result.error, 400);
            }
            return this.sendSuccess(res, { message: `User ${id} deleted` });
        });
        /**
         * POST /users/:id/promote-admin
         * Promote user to admin (requires admin role).
         * CONCEPT: Using authenticated request context
         */
        this.promoteAdmin = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.userService.promoteToAdmin(id);
            if (!result.ok) {
                return this.sendError(res, result.error, 400);
            }
            return this.sendSuccess(res, result.value);
        });
        this.userService = container_1.container.get('userService');
    }
}
exports.UserController = UserController;
/**
 * CONCEPT: Product controller
 */
class ProductController extends BaseController {
    constructor() {
        super();
        this.getAll = this.asyncHandler(async (_req, res) => {
            const products = await this.productService.getAll();
            this.sendSuccess(res, { items: products, total: products.length, page: 1, pageSize: products.length, hasMore: false });
        });
        this.getById = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.productService.getById(id);
            if (!result.ok)
                return this.sendError(res, result.error, 404);
            return this.sendSuccess(res, result.value);
        });
        this.create = this.asyncHandler(async (req, res) => {
            const result = await this.productService.create(req.body);
            if (!result.ok)
                return this.sendError(res, result.error.message, 400);
            return this.sendSuccess(res, result.value, 201);
        });
        this.update = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.productService.update(id, req.body);
            if (!result.ok) {
                const message = result.error instanceof Error ? result.error.message : String(result.error);
                return this.sendError(res, message, 400);
            }
            return this.sendSuccess(res, result.value);
        });
        this.delete = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.productService.delete(id);
            if (!result.ok)
                return this.sendError(res, result.error, 400);
            return this.sendSuccess(res, { message: `Product ${id} deleted` });
        });
        this.productService = container_1.container.get('productService');
    }
}
exports.ProductController = ProductController;
/**
 * CONCEPT: Order controller
 */
class OrderController extends BaseController {
    constructor() {
        super();
        this.getAll = this.asyncHandler(async (_req, res) => {
            const orders = await this.orderService.getAll();
            this.sendSuccess(res, { items: orders, total: orders.length, page: 1, pageSize: orders.length, hasMore: false });
        });
        this.getById = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.orderService.getById(id);
            if (!result.ok)
                return this.sendError(res, result.error, 404);
            return this.sendSuccess(res, result.value);
        });
        /**
         * POST /orders
         * Create a new order.
         * CONCEPT: Complex request body with validation
         */
        this.create = this.asyncHandler(async (req, res) => {
            const userId = req.userId;
            if (!userId)
                return this.sendError(res, 'User ID required', 401);
            const { items, address } = req.body;
            const result = await this.orderService.placeOrder(userId, items, address);
            if (!result.ok)
                return this.sendError(res, result.error, 400);
            return this.sendSuccess(res, result.value, 201);
        });
        /**
         * POST /orders/:id/cancel
         * Cancel an order.
         */
        this.cancel = this.asyncHandler(async (req, res) => {
            const { id } = req.params;
            const result = await this.orderService.cancelOrder(id);
            if (!result.ok)
                return this.sendError(res, result.error instanceof Error ? result.error.message : String(result.error), 400);
            return this.sendSuccess(res, result.value);
        });
        this.orderService = container_1.container.get('orderService');
    }
}
exports.OrderController = OrderController;
//# sourceMappingURL=index.js.map