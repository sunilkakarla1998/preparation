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
import { User, Product, Order, OrderItem, Address, Entity } from '@/types/index';
import { Repository, Result, WithoutEntity } from '@/types/generics';
import { ValidationError } from '@/types/guards';
/**
 * CONCEPT: Service pattern with generics
 * Abstract service provides common CRUD operations.
 * Concrete services (UserService) extend it and add specific logic.
 */
export declare abstract class BaseService<T extends Entity> {
    protected repository: Repository<T>;
    constructor(repository: Repository<T>);
    protected abstract validateInput(data: unknown): Result<WithoutEntity<T>, ValidationError>;
    create(data: unknown): Promise<Result<T, ValidationError>>;
    getById(id: string): Promise<Result<T, string>>;
    getAll(): Promise<T[]>;
    update(id: string, updates: unknown): Promise<Result<T, string | ValidationError>>;
    delete(id: string): Promise<Result<void, string>>;
}
/**
 * CONCEPT: Concrete service extending BaseService
 * UserService adds user-specific business logic.
 */
export declare class UserService extends BaseService<User> {
    /**
     * CONCEPT: Method overloading (same function name, different signatures)
     * findByEmail can be called with just a string for simple lookup.
     */
    findByEmail(email: string): Promise<Result<User, string>>;
    promoteToAdmin(userId: string): Promise<Result<User, string>>;
    /**
     * CONCEPT: Input validation using type guards
     * validateInput is required by BaseService abstract class
     */
    protected validateInput(data: unknown): Result<WithoutEntity<User>, ValidationError>;
}
/**
 * CONCEPT: Another concrete service
 */
export declare class ProductService extends BaseService<Product> {
    findByCategory(category: string): Promise<Product[]>;
    restockProduct(productId: string, quantity: number): Promise<Result<Product, string | ValidationError>>;
    protected validateInput(data: unknown): Result<WithoutEntity<Product>, ValidationError>;
}
/**
 * CONCEPT: Order service with complex business logic
 */
export declare class OrderService extends BaseService<Order> {
    protected repository: Repository<Order>;
    private userService;
    private productService;
    constructor(repository: Repository<Order>, userService: UserService, productService: ProductService);
    /**
     * CONCEPT: Async result handling with multiple steps
     * Each step can fail; we compose results together.
     */
    placeOrder(userId: string, items: OrderItem[], address: Address): Promise<Result<Order, string>>;
    cancelOrder(orderId: string): Promise<Result<Order, string | ValidationError>>;
    protected validateInput(data: unknown): Result<WithoutEntity<Order>, ValidationError>;
}
//# sourceMappingURL=index.d.ts.map