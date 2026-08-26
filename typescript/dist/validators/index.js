"use strict";
/**
 * TYPESCRIPT CONCEPT: Request/Response Validation & DTOs
 *
 * DTOs (Data Transfer Objects) define the shape of request/response bodies.
 * They enable:
 *   - Type checking at compile time
 *   - Runtime validation
 *   - Clear API contracts
 *
 * CONCEPT: Class-based validation for runtime safety
 * Not just TypeScript types, but actual validation logic.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateCreateUserRequest = validateCreateUserRequest;
exports.validateCreateProductRequest = validateCreateProductRequest;
exports.validateCreateOrderRequest = validateCreateOrderRequest;
/**
 * CONCEPT: Validator function — type guard + validation
 */
function validateCreateUserRequest(data) {
    if (typeof data !== 'object' || data === null) {
        return { ok: false, error: 'Request body must be an object' };
    }
    const obj = data;
    if (typeof obj.name !== 'string' || obj.name.length < 2) {
        return { ok: false, error: 'Name must be at least 2 characters' };
    }
    if (typeof obj.email !== 'string' || !obj.email.includes('@')) {
        return { ok: false, error: 'Invalid email format' };
    }
    if (typeof obj.age !== 'number' || obj.age < 0 || obj.age > 150) {
        return { ok: false, error: 'Age must be between 0 and 150' };
    }
    if (obj.role !== 'admin' && obj.role !== 'user') {
        return { ok: false, error: 'Role must be "admin" or "user"' };
    }
    if (typeof obj.isActive !== 'boolean') {
        return { ok: false, error: 'isActive must be a boolean' };
    }
    return { ok: true };
}
function validateCreateProductRequest(data) {
    if (typeof data !== 'object' || data === null) {
        return { ok: false, error: 'Request body must be an object' };
    }
    const obj = data;
    if (typeof obj.name !== 'string' || obj.name.length < 2) {
        return { ok: false, error: 'Product name required' };
    }
    if (typeof obj.price !== 'number' || obj.price < 0) {
        return { ok: false, error: 'Price must be a positive number' };
    }
    if (typeof obj.stock !== 'number' || obj.stock < 0) {
        return { ok: false, error: 'Stock must be a non-negative number' };
    }
    return { ok: true };
}
function validateCreateOrderRequest(data) {
    if (typeof data !== 'object' || data === null) {
        return { ok: false, error: 'Request body must be an object' };
    }
    const obj = data;
    if (!Array.isArray(obj.items)) {
        return { ok: false, error: 'Items must be an array' };
    }
    if (obj.items.length === 0) {
        return { ok: false, error: 'Order must contain at least one item' };
    }
    if (typeof obj.address !== 'object' || obj.address === null) {
        return { ok: false, error: 'Address is required' };
    }
    return { ok: true };
}
//# sourceMappingURL=index.js.map