/**
 * TYPESCRIPT CONCEPT: Controllers
 *
 * Controllers handle HTTP requests and responses.
 * They are thin — they delegate to services for business logic.
 *
 * Key pattern: Controllers receive services via DI container,
 * handle input/output, and let the service layer do the real work.
 */
import { Request, Response } from 'express';
/**
 * CONCEPT: Base controller with common response methods
 * All controllers extend this for consistent response formatting.
 */
export declare abstract class BaseController {
    /**
     * Send a successful JSON response.
     * CONCEPT: Generic method for type-safe responses
     */
    protected sendSuccess<T>(res: Response, data: T, statusCode?: number): Response;
    /**
     * Send an error response.
     */
    protected sendError(res: Response, error: string, statusCode?: number): Response;
    /**
     * CONCEPT: Async route handler wrapper
     * Catches errors and sends error response automatically.
     */
    protected asyncHandler: (fn: (req: any, res: Response) => Promise<void | Response>) => (req: Request, res: Response) => Promise<void>;
}
/**
 * CONCEPT: User controller
 * Handles all user-related routes.
 */
export declare class UserController extends BaseController {
    private userService;
    constructor();
    /**
     * GET /users
     * Returns all users.
     */
    getAll: (req: Request, res: Response) => Promise<void>;
    /**
     * GET /users/:id
     * Returns a single user by ID.
     * CONCEPT: Path parameter extraction
     */
    getById: (req: Request, res: Response) => Promise<void>;
    /**
     * GET /users/email/:email
     * Find user by email.
     */
    getByEmail: (req: Request, res: Response) => Promise<void>;
    /**
     * POST /users
     * Create a new user.
     * CONCEPT: Request body validation and error handling
     */
    create: (req: Request, res: Response) => Promise<void>;
    /**
     * PATCH /users/:id
     * Update user by ID.
     */
    update: (req: Request, res: Response) => Promise<void>;
    /**
     * DELETE /users/:id
     * Delete user by ID.
     */
    delete: (req: Request, res: Response) => Promise<void>;
    /**
     * POST /users/:id/promote-admin
     * Promote user to admin (requires admin role).
     * CONCEPT: Using authenticated request context
     */
    promoteAdmin: (req: Request, res: Response) => Promise<void>;
}
/**
 * CONCEPT: Product controller
 */
export declare class ProductController extends BaseController {
    private productService;
    constructor();
    getAll: (req: Request, res: Response) => Promise<void>;
    getById: (req: Request, res: Response) => Promise<void>;
    create: (req: Request, res: Response) => Promise<void>;
    update: (req: Request, res: Response) => Promise<void>;
    delete: (req: Request, res: Response) => Promise<void>;
}
/**
 * CONCEPT: Order controller
 */
export declare class OrderController extends BaseController {
    private orderService;
    constructor();
    getAll: (req: Request, res: Response) => Promise<void>;
    getById: (req: Request, res: Response) => Promise<void>;
    /**
     * POST /orders
     * Create a new order.
     * CONCEPT: Complex request body with validation
     */
    create: (req: Request, res: Response) => Promise<void>;
    /**
     * POST /orders/:id/cancel
     * Cancel an order.
     */
    cancel: (req: Request, res: Response) => Promise<void>;
}
//# sourceMappingURL=index.d.ts.map