"use strict";
/**
 * TYPESCRIPT CONCEPT: Dependency Injection Container
 *
 * Instead of importing services directly in controllers,
 * we use a container to manage all service instances.
 *
 * Benefits:
 *   - Easy to swap implementations (testing, different DBs)
 *   - Single source of truth for what depends on what
 *   - Lazy initialization — services created only when needed
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.container = exports.Container = void 0;
exports.setupContainer = setupContainer;
const generics_1 = require("@/types/generics");
const index_1 = require("./index");
/**
 * CONCEPT: Service container — singleton pattern
 * All services are created once and reused.
 */
class Container {
    constructor() {
        this.services = new Map();
    }
    static getInstance() {
        if (!Container.instance) {
            Container.instance = new Container();
        }
        return Container.instance;
    }
    /**
     * Register a service with a factory function.
     * The factory creates the service when first requested.
     */
    register(key, factory) {
        this.services.set(key, { factory, instance: null });
    }
    /**
     * Get a service, creating it if needed (lazy initialization).
     */
    get(key) {
        const service = this.services.get(key);
        if (!service)
            throw new Error(`Service not registered: ${key}`);
        if (!service.instance) {
            service.instance = service.factory(this);
        }
        return service.instance;
    }
}
exports.Container = Container;
/**
 * CONCEPT: Container setup
 * Register all services with their dependencies.
 */
function setupContainer() {
    const container = Container.getInstance();
    // Register repositories
    container.register('userRepository', () => new generics_1.Repository());
    container.register('productRepository', () => new generics_1.Repository());
    container.register('orderRepository', () => new generics_1.Repository());
    // Register services (they depend on repositories)
    container.register('userService', (c) => new index_1.UserService(c.get('userRepository')));
    container.register('productService', (c) => new index_1.ProductService(c.get('productRepository')));
    container.register('orderService', (c) => new index_1.OrderService(c.get('orderRepository'), c.get('userService'), c.get('productService')));
    return container;
}
/**
 * CONCEPT: Global container instance
 * Exported so controllers can access services.
 */
exports.container = setupContainer();
//# sourceMappingURL=container.js.map