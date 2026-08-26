"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRequest = exports.requireRole = exports.authMiddleware = exports.ValidationError = exports.createErrorHandlerMiddleware = exports.createLoggingMiddleware = void 0;
exports.measureTime = measureTime;
exports.log = log;
/**
 * Logger middleware — logs every request.
 * CONCEPT: Middleware as a function that returns a function (factory pattern).
 */
const createLoggingMiddleware = () => {
    return (req, res, next) => {
        const start = Date.now();
        const originalSend = res.send;
        // CONCEPT: Function override — capture when response is sent
        res.send = function (data) {
            const duration = Date.now() - start;
            console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
            return originalSend.call(this, data);
        };
        next();
    };
};
exports.createLoggingMiddleware = createLoggingMiddleware;
/**
 * Error handling middleware — catches errors and sends consistent responses.
 * CONCEPT: Error middleware has 4 parameters (Express recognizes this).
 */
const createErrorHandlerMiddleware = () => {
    return (err, _req, res, _next) => {
        console.error(`[ERROR] ${err.message}`, err);
        const statusCode = err instanceof ValidationError ? 400 : 500;
        res.status(statusCode).json({
            success: false,
            error: err.message,
            ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
        });
    };
};
exports.createErrorHandlerMiddleware = createErrorHandlerMiddleware;
/**
 * Custom error class for validation errors.
 */
class ValidationError extends Error {
    constructor(field, message) {
        super(message);
        this.field = field;
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
/**
 * CONCEPT: Decorator pattern — enhances a function with additional behavior.
 * This decorator measures execution time.
 */
function measureTime(_target, propertyKey, descriptor) {
    const originalMethod = descriptor.value;
    descriptor.value = async function (...args) {
        const start = Date.now();
        const result = await originalMethod.apply(this, args);
        const duration = Date.now() - start;
        console.log(`⏱️  ${propertyKey} took ${duration}ms`);
        return result;
    };
    return descriptor;
}
/**
 * CONCEPT: Decorator for logging function calls.
 */
function log(_target, propertyKey, descriptor) {
    const originalMethod = descriptor.value;
    descriptor.value = function (...args) {
        console.log(`→ ${propertyKey}(${JSON.stringify(args)})`);
        const result = originalMethod.apply(this, args);
        console.log(`← ${propertyKey} returned:`, result);
        return result;
    };
    return descriptor;
}
/**
 * CONCEPT: Authentication middleware
 * Extracts userId from request, validates it exists.
 */
const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ success: false, error: 'Missing authorization header' });
        return;
    }
    // Simulate JWT decode — in real app use jsonwebtoken package
    const token = authHeader.substring(7);
    try {
        // This is fake — real JWT decode would go here
        const decoded = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
        req.userId = decoded.userId;
        req.userRole = decoded.role;
    }
    catch {
        res.status(401).json({ success: false, error: 'Invalid token' });
        return;
    }
    next();
};
exports.authMiddleware = authMiddleware;
/**
 * CONCEPT: Role-based access control middleware
 * Returns a function that checks if user has required role.
 */
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.userRole || !allowedRoles.includes(req.userRole)) {
            res.status(403).json({ success: false, error: 'Insufficient permissions' });
            return;
        }
        next();
    };
};
exports.requireRole = requireRole;
/**
 * CONCEPT: Request validation middleware
 * Generic function that validates request body matches a schema.
 */
const validateRequest = (validator) => (req, res, next) => {
    const validation = validator(req.body);
    if (!validation.ok) {
        res.status(400).json({ success: false, error: validation.error });
        return;
    }
    next();
};
exports.validateRequest = validateRequest;
//# sourceMappingURL=index.js.map