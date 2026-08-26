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
/**
 * CONCEPT: Request DTO — defines what clients send
 */
export interface CreateUserRequest {
    name: string;
    email: string;
    age: number;
    role: 'admin' | 'user';
    isActive: boolean;
}
/**
 * CONCEPT: Validator function — type guard + validation
 */
export declare function validateCreateUserRequest(data: unknown): {
    ok: boolean;
    error?: string;
};
/**
 * CONCEPT: Create product request DTO
 */
export interface CreateProductRequest {
    name: string;
    description: string;
    price: number;
    stock: number;
    category: string;
    sellerId: string;
}
export declare function validateCreateProductRequest(data: unknown): {
    ok: boolean;
    error?: string;
};
/**
 * CONCEPT: Create order request DTO
 */
export interface CreateOrderRequest {
    items: Array<{
        productId: string;
        quantity: number;
    }>;
    address: {
        street: string;
        city: string;
        state: string;
        zipCode: string;
        country: string;
    };
}
export declare function validateCreateOrderRequest(data: unknown): {
    ok: boolean;
    error?: string;
};
//# sourceMappingURL=index.d.ts.map