/**
 * TYPESCRIPT CONCEPT: Type Guards & Narrowing
 *
 * Type guards are functions that return a TypeScript type predicate.
 * They tell the compiler "if this function returns true, the value IS of this type".
 *
 * This lets you use runtime checks that also update the compile-time type.
 */
import { User, Product, OrderStatus, Entity } from './index';
/**
 * CONCEPT: Type predicate — `is User`
 * After this returns true, TypeScript KNOWS the value is a User.
 */
export declare function isUser(value: unknown): value is User;
/**
 * CONCEPT: Type predicate — `is Product`
 */
export declare function isProduct(value: unknown): value is Product;
/**
 * CONCEPT: Type narrowing in function
 * After calling isEntity(), TypeScript knows it's Entity
 */
export declare function isEntity(value: unknown): value is Entity;
/**
 * CONCEPT: Discriminated union narrowing
 * status is the discriminant — each case has a different value for status.
 */
export declare function getOrderStatusMessage(status: OrderStatus): string;
/**
 * CONCEPT: Error type guard
 * Checks if something is an Error instance.
 */
export declare function isError(value: unknown): value is Error;
/**
 * CONCEPT: Custom error class
 * Allows catching specific error types.
 */
export declare class ValidationError extends Error {
    field: string;
    constructor(field: string, message: string);
}
/**
 * CONCEPT: Type guard for custom errors
 */
export declare function isValidationError(value: unknown): value is ValidationError;
//# sourceMappingURL=guards.d.ts.map