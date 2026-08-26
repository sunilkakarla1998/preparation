"use strict";
/**
 * TYPESCRIPT CONCEPT: Service Layer with Error Handling
 *
 * Services contain business logic. This layer:
 *   - Uses generic repositories
 *   - Returns Result<T, E> for proper error handling
 *   - Validates inputs with type guards
 *   - Has no dependency on HTTP/Express (testable in isolation)
 *
 * CONCEPT: Constructor Dependency Injection
 * Services receive their dependencies via constructor, not import.
 * This makes them testable — you can inject mock repositories.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderService = exports.ProductService = exports.UserService = exports.BaseService = void 0;
const index_1 = require("@/types/index");
const generics_1 = require("@/types/generics");
const guards_1 = require("@/types/guards");
const uuid_1 = require("uuid");
/**
 * CONCEPT: Service pattern with generics
 * Abstract service provides common CRUD operations.
 * Concrete services (UserService) extend it and add specific logic.
 */
class BaseService {
    constructor(repository) {
        this.repository = repository;
    }
    async create(data) {
        const validation = this.validateInput(data);
        if (!validation.ok)
            return (0, generics_1.Err)(validation.error);
        const entity = {
            id: (0, uuid_1.v4)(),
            createdAt: new Date(),
            updatedAt: new Date(),
            ...validation.value,
        };
        await this.repository.create(entity);
        return (0, generics_1.Ok)(entity);
    }
    async getById(id) {
        const item = await this.repository.findById(id);
        return item ? (0, generics_1.Ok)(item) : (0, generics_1.Err)(`Not found: ${id}`);
    }
    async getAll() {
        return this.repository.findAll();
    }
    async update(id, updates) {
        const validation = this.validateInput(updates);
        if (!validation.ok)
            return (0, generics_1.Err)(validation.error);
        try {
            const updated = await this.repository.update(id, validation.value);
            return (0, generics_1.Ok)(updated);
        }
        catch (err) {
            return (0, generics_1.Err)(err instanceof Error ? err.message : 'Update failed');
        }
    }
    async delete(id) {
        try {
            await this.repository.delete(id);
            return (0, generics_1.Ok)(undefined);
        }
        catch (err) {
            return (0, generics_1.Err)(err instanceof Error ? err.message : 'Delete failed');
        }
    }
}
exports.BaseService = BaseService;
/**
 * CONCEPT: Concrete service extending BaseService
 * UserService adds user-specific business logic.
 */
class UserService extends BaseService {
    /**
     * CONCEPT: Method overloading (same function name, different signatures)
     * findByEmail can be called with just a string for simple lookup.
     */
    async findByEmail(email) {
        const users = await this.repository.findAll();
        const user = users.find((u) => u.email === email);
        return user ? (0, generics_1.Ok)(user) : (0, generics_1.Err)(`User not found: ${email}`);
    }
    async promoteToAdmin(userId) {
        const result = await this.update(userId, { role: 'admin' });
        return result.ok ? (0, generics_1.Ok)(result.value) : (0, generics_1.Err)(result.error instanceof Error ? result.error.message : String(result.error));
    }
    /**
     * CONCEPT: Input validation using type guards
     * validateInput is required by BaseService abstract class
     */
    validateInput(data) {
        if (!(0, guards_1.isUser)(data)) {
            return (0, generics_1.Err)(new guards_1.ValidationError('user', 'Invalid user data'));
        }
        const { name, email, age, role, isActive } = data;
        if (!name || name.length < 2) {
            return (0, generics_1.Err)(new guards_1.ValidationError('name', 'Name must be at least 2 characters'));
        }
        if (!email || !email.includes('@')) {
            return (0, generics_1.Err)(new guards_1.ValidationError('email', 'Invalid email format'));
        }
        if (age < 0 || age > 150) {
            return (0, generics_1.Err)(new guards_1.ValidationError('age', 'Age must be between 0 and 150'));
        }
        return (0, generics_1.Ok)({ name, email, age, role, isActive });
    }
}
exports.UserService = UserService;
/**
 * CONCEPT: Another concrete service
 */
class ProductService extends BaseService {
    async findByCategory(category) {
        const products = await this.repository.findAll();
        return products.filter((p) => p.category === category);
    }
    async restockProduct(productId, quantity) {
        return this.update(productId, { stock: quantity });
    }
    validateInput(data) {
        if (!(0, guards_1.isProduct)(data)) {
            return (0, generics_1.Err)(new guards_1.ValidationError('product', 'Invalid product data'));
        }
        const { name, description, price, stock, category, sellerId } = data;
        if (!name || name.length < 2) {
            return (0, generics_1.Err)(new guards_1.ValidationError('name', 'Product name required'));
        }
        if (price < 0) {
            return (0, generics_1.Err)(new guards_1.ValidationError('price', 'Price cannot be negative'));
        }
        if (stock < 0) {
            return (0, generics_1.Err)(new guards_1.ValidationError('stock', 'Stock cannot be negative'));
        }
        return (0, generics_1.Ok)({ name, description, price, stock, category, sellerId });
    }
}
exports.ProductService = ProductService;
/**
 * CONCEPT: Order service with complex business logic
 */
class OrderService extends BaseService {
    constructor(repository, userService, productService) {
        super(repository);
        this.repository = repository;
        this.userService = userService;
        this.productService = productService;
    }
    /**
     * CONCEPT: Async result handling with multiple steps
     * Each step can fail; we compose results together.
     */
    async placeOrder(userId, items, address) {
        // Step 1: Verify user exists
        const userResult = await this.userService.getById(userId);
        if (!userResult.ok)
            return (0, generics_1.Err)(userResult.error);
        // Step 2: Verify all products exist and calculate total
        let totalPrice = 0;
        for (const item of items) {
            const productResult = await this.productService.getById(item.productId);
            if (!productResult.ok)
                return (0, generics_1.Err)(productResult.error);
            totalPrice += productResult.value.price * item.quantity;
        }
        // Step 3: Create order
        const order = {
            id: (0, uuid_1.v4)(),
            userId,
            items,
            totalPrice,
            status: index_1.OrderStatus.PENDING,
            shippingAddress: address,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        await this.repository.create(order);
        return (0, generics_1.Ok)(order);
    }
    async cancelOrder(orderId) {
        const result = await this.getById(orderId);
        if (!result.ok)
            return (0, generics_1.Err)(result.error);
        if (result.value.status === index_1.OrderStatus.DELIVERED) {
            return (0, generics_1.Err)('Cannot cancel delivered orders');
        }
        return this.update(orderId, { status: index_1.OrderStatus.CANCELLED });
    }
    validateInput(data) {
        // Order validation happens during placeOrder, not here
        return (0, generics_1.Ok)(data);
    }
}
exports.OrderService = OrderService;
//# sourceMappingURL=index.js.map