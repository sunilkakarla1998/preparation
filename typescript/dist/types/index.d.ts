/**
 * TYPESCRIPT CONCEPT: Type Definitions & Interfaces
 *
 * Interfaces define the shape of objects. Unlike types, interfaces:
 *   - Can be extended (inheritance)
 *   - Can be implemented by classes
 *   - Support declaration merging
 *
 * Best practice: Use interfaces for object contracts, types for unions/intersections.
 */
/**
 * Base entity interface — all domain models extend this.
 * CONCEPT: Generic constraint (you'll see <T extends Entity> in services)
 */
export interface Entity {
    id: string;
    createdAt: Date;
    updatedAt: Date;
}
/**
 * User entity — represents a person in the system.
 * CONCEPT: Interface inheritance (extends Entity)
 */
export interface User extends Entity {
    name: string;
    email: string;
    age: number;
    role: 'admin' | 'user';
    isActive: boolean;
}
/**
 * Product entity — represents an item for sale.
 */
export interface Product extends Entity {
    name: string;
    description: string;
    price: number;
    stock: number;
    category: ProductCategory;
    sellerId: string;
}
/**
 * CONCEPT: Enum — a set of named constants
 * Better than magic strings: ProductCategory.ELECTRONICS vs 'electronics'
 */
export declare enum ProductCategory {
    ELECTRONICS = "electronics",
    BOOKS = "books",
    CLOTHING = "clothing",
    FOOD = "food",
    OTHER = "other"
}
/**
 * Order entity — represents a purchase.
 */
export interface Order extends Entity {
    userId: string;
    items: OrderItem[];
    totalPrice: number;
    status: OrderStatus;
    shippingAddress: Address;
}
/**
 * CONCEPT: Nested interface — used inside Order
 */
export interface OrderItem {
    productId: string;
    quantity: number;
    priceAtPurchase: number;
}
/**
 * CONCEPT: Literal union type — only these values allowed
 */
export declare enum OrderStatus {
    PENDING = "pending",
    PAID = "paid",
    SHIPPED = "shipped",
    DELIVERED = "delivered",
    CANCELLED = "cancelled"
}
/**
 * CONCEPT: Nested interface — embedded value object
 * Not a full entity (no id/timestamps), just a data structure
 */
export interface Address {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
}
/**
 * CONCEPT: Generic interface
 * ApiResponse<T> wraps any data type T — used for all HTTP responses
 */
export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
    error?: string;
}
/**
 * CONCEPT: Generic interface with constraints
 * Paginated<T> — T must be an array. Used for list endpoints.
 */
export interface Paginated<T extends any[]> {
    items: T;
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
}
//# sourceMappingURL=index.d.ts.map