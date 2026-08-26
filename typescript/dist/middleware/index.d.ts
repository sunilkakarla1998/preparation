/**
 * TYPESCRIPT CONCEPT: Middleware & Decorators
 *
 * Middleware processes requests before they reach route handlers.
 * Decorators are functions that modify or enhance other functions.
 *
 * Both are advanced patterns in TypeScript that let you:
 *   - Add cross-cutting concerns (logging, auth, error handling)
 *   - Keep route handlers clean
 *   - Reuse logic across multiple routes
 */
import { Request, Response, NextFunction } from 'express';
/**
 * CONCEPT: Express middleware signature
 * Middleware intercepts requests, can modify req/res, call next() to continue.
 */
export interface ExpressMiddleware {
    (req: Request, res: Response, next: NextFunction): void | Promise<void>;
}
/**
 * CONCEPT: Request context enrichment
 * Middleware adds type-safe properties to the request object.
 */
export interface AuthenticatedRequest extends Request {
    userId?: string;
    userRole?: 'admin' | 'user';
}
/**
 * Logger middleware — logs every request.
 * CONCEPT: Middleware as a function that returns a function (factory pattern).
 */
export declare const createLoggingMiddleware: () => ExpressMiddleware;
/**
 * Error handling middleware — catches errors and sends consistent responses.
 * CONCEPT: Error middleware has 4 parameters (Express recognizes this).
 */
export declare const createErrorHandlerMiddleware: () => ((err: Error, req: Request, res: Response, next: NextFunction) => void);
/**
 * Custom error class for validation errors.
 */
export declare class ValidationError extends Error {
    field: string;
    constructor(field: string, message: string);
}
/**
 * CONCEPT: Decorator pattern — enhances a function with additional behavior.
 * This decorator measures execution time.
 */
export declare function measureTime(_target: any, propertyKey: string, descriptor: PropertyDescriptor): PropertyDescriptor;
/**
 * CONCEPT: Decorator for logging function calls.
 */
export declare function log(_target: any, propertyKey: string, descriptor: PropertyDescriptor): PropertyDescriptor;
/**
 * CONCEPT: Authentication middleware
 * Extracts userId from request, validates it exists.
 */
export declare const authMiddleware: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
/**
 * CONCEPT: Role-based access control middleware
 * Returns a function that checks if user has required role.
 */
export declare const requireRole: (allowedRoles: string[]) => (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
/**
 * CONCEPT: Request validation middleware
 * Generic function that validates request body matches a schema.
 */
export declare const validateRequest: (validator: (data: unknown) => {
    ok: boolean;
    error?: string;
}) => (req: Request, res: Response, next: NextFunction) => void;
//# sourceMappingURL=index.d.ts.map