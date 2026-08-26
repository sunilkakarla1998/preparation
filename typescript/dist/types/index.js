"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderStatus = exports.ProductCategory = void 0;
/**
 * CONCEPT: Enum — a set of named constants
 * Better than magic strings: ProductCategory.ELECTRONICS vs 'electronics'
 */
var ProductCategory;
(function (ProductCategory) {
    ProductCategory["ELECTRONICS"] = "electronics";
    ProductCategory["BOOKS"] = "books";
    ProductCategory["CLOTHING"] = "clothing";
    ProductCategory["FOOD"] = "food";
    ProductCategory["OTHER"] = "other";
})(ProductCategory || (exports.ProductCategory = ProductCategory = {}));
/**
 * CONCEPT: Literal union type — only these values allowed
 */
var OrderStatus;
(function (OrderStatus) {
    OrderStatus["PENDING"] = "pending";
    OrderStatus["PAID"] = "paid";
    OrderStatus["SHIPPED"] = "shipped";
    OrderStatus["DELIVERED"] = "delivered";
    OrderStatus["CANCELLED"] = "cancelled";
})(OrderStatus || (exports.OrderStatus = OrderStatus = {}));
//# sourceMappingURL=index.js.map