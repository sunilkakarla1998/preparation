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
/**
 * CONCEPT: Service container — singleton pattern
 * All services are created once and reused.
 */
export declare class Container {
    private static instance;
    private services;
    private constructor();
    static getInstance(): Container;
    /**
     * Register a service with a factory function.
     * The factory creates the service when first requested.
     */
    register<T>(key: string, factory: (container: Container) => T): void;
    /**
     * Get a service, creating it if needed (lazy initialization).
     */
    get<T>(key: string): T;
}
/**
 * CONCEPT: Container setup
 * Register all services with their dependencies.
 */
export declare function setupContainer(): Container;
/**
 * CONCEPT: Global container instance
 * Exported so controllers can access services.
 */
export declare const container: Container;
//# sourceMappingURL=container.d.ts.map