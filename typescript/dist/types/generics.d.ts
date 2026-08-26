/**
 * TYPESCRIPT CONCEPT: Generics
 *
 * Generics allow you to write code that works with ANY type, while maintaining type safety.
 * You'll see <T>, <U>, etc. throughout this file — these are type variables.
 *
 * Example: Repository<T> can be Repository<User>, Repository<Product>, etc.
 * Each concrete type gets its own compile-time type checking.
 */
import { Entity } from './index';
/**
 * CONCEPT: Generic class with constraint
 * T must extend Entity (must have id, createdAt, updatedAt).
 * This repository works with any entity that has those fields.
 */
export declare class Repository<T extends Entity> {
    private db;
    create(item: T): Promise<T>;
    findById(id: string): Promise<T | null>;
    findAll(): Promise<T[]>;
    update(id: string, updates: Partial<T>): Promise<T>;
    delete(id: string): Promise<void>;
}
/**
 * CONCEPT: Generic type alias with union
 * Result<T, E> — either a success (T) or error (E)
 * Inspired by Rust's Result type. No try/catch needed!
 */
export type Result<T, E> = {
    ok: true;
    value: T;
} | {
    ok: false;
    error: E;
};
/**
 * CONCEPT: Helper functions for Result
 */
export declare const Ok: <T, E>(value: T) => Result<T, E>;
export declare const Err: <T, E>(error: E) => Result<T, E>;
/**
 * CONCEPT: Generic function
 * mapResult transforms the success value if result is Ok, keeps error if Err.
 */
export declare function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E>;
/**
 * CONCEPT: Utility generic type — Omit
 * Omit<T, K> — all properties of T EXCEPT K
 *
 * Example: Omit<User, 'id' | 'createdAt'> — User without id and createdAt
 */
export type WithoutEntity<T extends Entity> = Omit<T, keyof Entity>;
/**
 * CONCEPT: Utility generic type — Partial
 * Partial<T> — all properties of T are optional (?:)
 *
 * Example: Partial<User> — like UpdateUserDto, all fields optional
 */
export type UpdateInput<T> = Partial<T>;
/**
 * CONCEPT: Utility generic type — Record
 * Record<K, V> — an object with keys of type K and values of type V
 *
 * Example: Record<'admin' | 'user', number> = { admin: 5, user: 10 }
 */
export type RolePermissions = Record<'admin' | 'user' | 'guest', string[]>;
/**
 * CONCEPT: Pick — select specific properties
 * Pick<T, K> — only the properties in K from T
 *
 * Example: Pick<User, 'id' | 'email'> — only id and email
 */
export type UserPublicProfile = Pick<import('./index').User, 'id' | 'name' | 'email'>;
/**
 * CONCEPT: Readonly — immutable properties
 * All properties cannot be modified after creation
 */
export type ReadonlyEntity<T extends Entity> = Readonly<T>;
/**
 * CONCEPT: Conditional type
 * If T is an array, get the element type, otherwise get T itself
 *
 * Example: ArrayElement<number[]> = number
 * Example: ArrayElement<string> = string
 */
export type ArrayElement<T> = T extends Array<infer U> ? U : T;
//# sourceMappingURL=generics.d.ts.map