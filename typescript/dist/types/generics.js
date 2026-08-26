"use strict";
/**
 * TYPESCRIPT CONCEPT: Generics
 *
 * Generics allow you to write code that works with ANY type, while maintaining type safety.
 * You'll see <T>, <U>, etc. throughout this file — these are type variables.
 *
 * Example: Repository<T> can be Repository<User>, Repository<Product>, etc.
 * Each concrete type gets its own compile-time type checking.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Err = exports.Ok = exports.Repository = void 0;
exports.mapResult = mapResult;
/**
 * CONCEPT: Generic class with constraint
 * T must extend Entity (must have id, createdAt, updatedAt).
 * This repository works with any entity that has those fields.
 */
class Repository {
    constructor() {
        this.db = new Map();
    }
    async create(item) {
        this.db.set(item.id, item);
        return item;
    }
    async findById(id) {
        return this.db.get(id) || null;
    }
    async findAll() {
        return Array.from(this.db.values());
    }
    async update(id, updates) {
        const item = this.db.get(id);
        if (!item)
            throw new Error(`Item ${id} not found`);
        const updated = { ...item, ...updates, updatedAt: new Date() };
        this.db.set(id, updated);
        return updated;
    }
    async delete(id) {
        this.db.delete(id);
    }
}
exports.Repository = Repository;
/**
 * CONCEPT: Helper functions for Result
 */
const Ok = (value) => ({ ok: true, value });
exports.Ok = Ok;
const Err = (error) => ({ ok: false, error });
exports.Err = Err;
/**
 * CONCEPT: Generic function
 * mapResult transforms the success value if result is Ok, keeps error if Err.
 */
function mapResult(result, fn) {
    return result.ok ? (0, exports.Ok)(fn(result.value)) : result;
}
//# sourceMappingURL=generics.js.map