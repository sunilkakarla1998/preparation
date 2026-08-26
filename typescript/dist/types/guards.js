"use strict";
/**
 * TYPESCRIPT CONCEPT: Type Guards & Narrowing
 *
 * Type guards are functions that return a TypeScript type predicate.
 * They tell the compiler "if this function returns true, the value IS of this type".
 *
 * This lets you use runtime checks that also update the compile-time type.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationError = void 0;
exports.isUser = isUser;
exports.isProduct = isProduct;
exports.isEntity = isEntity;
exports.getOrderStatusMessage = getOrderStatusMessage;
exports.isError = isError;
exports.isValidationError = isValidationError;
const index_1 = require("./index");
/**
 * CONCEPT: Type predicate — `is User`
 * After this returns true, TypeScript KNOWS the value is a User.
 */
function isUser(value) {
    if (typeof value !== 'object' || value === null)
        return false;
    const obj = value;
    return (typeof obj.id === 'string' &&
        typeof obj.name === 'string' &&
        typeof obj.email === 'string' &&
        typeof obj.age === 'number' &&
        (obj.role === 'admin' || obj.role === 'user') &&
        typeof obj.isActive === 'boolean');
}
/**
 * CONCEPT: Type predicate — `is Product`
 */
function isProduct(value) {
    if (typeof value !== 'object' || value === null)
        return false;
    const obj = value;
    return (typeof obj.id === 'string' &&
        typeof obj.name === 'string' &&
        typeof obj.price === 'number' &&
        typeof obj.stock === 'number');
}
/**
 * CONCEPT: Type narrowing in function
 * After calling isEntity(), TypeScript knows it's Entity
 */
function isEntity(value) {
    return (typeof value === 'object' &&
        value !== null &&
        'id' in value &&
        'createdAt' in value &&
        'updatedAt' in value);
}
/**
 * CONCEPT: Discriminated union narrowing
 * status is the discriminant — each case has a different value for status.
 */
function getOrderStatusMessage(status) {
    switch (status) {
        case index_1.OrderStatus.PENDING:
            return 'Order is waiting for payment';
        case index_1.OrderStatus.PAID:
            return 'Payment received, preparing to ship';
        case index_1.OrderStatus.SHIPPED:
            return 'Order is on the way';
        case index_1.OrderStatus.DELIVERED:
            return 'Order has arrived';
        case index_1.OrderStatus.CANCELLED:
            return 'Order was cancelled';
        default:
            const _exhaustive = status;
            return _exhaustive; // TypeScript error if status is not handled!
    }
}
/**
 * CONCEPT: Error type guard
 * Checks if something is an Error instance.
 */
function isError(value) {
    return value instanceof Error;
}
/**
 * CONCEPT: Custom error class
 * Allows catching specific error types.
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
 * CONCEPT: Type guard for custom errors
 */
function isValidationError(value) {
    return value instanceof ValidationError;
}
//# sourceMappingURL=guards.js.map