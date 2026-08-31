// =============================================================
// db.js — In-memory data store
// =============================================================
// No real database needed to learn GraphQL.
// This file acts as a simple in-memory store.
// In production you would replace these arrays with real
// database calls (Prisma, Sequelize, DynamoDB SDK, etc.)
// =============================================================

// ── Users ──────────────────────────────────────────────────
const users = [
    { id: "1", name: "Alice",   email: "alice@example.com", role: "ADMIN",  age: 30 },
    { id: "2", name: "Bob",     email: "bob@example.com",   role: "USER",   age: 25 },
    { id: "3", name: "Charlie", email: "charlie@example.com",role: "USER",  age: 35 },
];

// ── Posts ───────────────────────────────────────────────────
const posts = [
    { id: "1", title: "GraphQL Basics",    body: "GraphQL is a query language...", authorId: "1", published: true,  tags: ["graphql", "api"],    likes: 10 },
    { id: "2", title: "Apollo Server",     body: "Apollo Server makes it easy...", authorId: "1", published: true,  tags: ["apollo", "graphql"], likes: 5  },
    { id: "3", title: "Draft Post",        body: "Work in progress...",            authorId: "2", published: false, tags: ["draft"],             likes: 0  },
    { id: "4", title: "REST vs GraphQL",   body: "Comparing REST and GraphQL...", authorId: "2", published: true,  tags: ["rest", "graphql"],   likes: 8  },
];

// ── Comments ────────────────────────────────────────────────
const comments = [
    { id: "1", text: "Great post!",     postId: "1", authorId: "2" },
    { id: "2", text: "Very helpful.",   postId: "1", authorId: "3" },
    { id: "3", text: "Nice write-up.",  postId: "2", authorId: "3" },
];

// ── ID counter (simulates auto-increment) ──────────────────
let nextId = 100;
const generateId = () => String(nextId++);

module.exports = { users, posts, comments, generateId };
