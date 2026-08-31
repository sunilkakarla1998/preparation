// =============================================================
// schema.js — GraphQL Type Definitions
// =============================================================
// This file defines the SHAPE of your API using SDL
// (Schema Definition Language). Think of it as a contract
// between the client and server:
//   - What types exist
//   - What queries can be made
//   - What mutations can be performed
//   - What fields each type exposes
//
// KEY CONCEPTS COVERED:
//   type        — object type (your data shape)
//   input       — input object for mutations (like a DTO)
//   enum        — a fixed set of allowed values
//   interface   — shared fields across multiple types
//   union       — a field that can return one of many types
//   Query       — read operations (GET equivalent)
//   Mutation    — write operations (POST/PUT/DELETE equivalent)
//   !           — non-nullable (field must always return a value)
//   [Type]      — list of items
//   [Type!]!    — non-null list of non-null items
// =============================================================

const typeDefs = `#graphql

  # ===========================================================
  # ENUM — a fixed set of allowed string values.
  # The schema enforces that only these values are valid.
  # ===========================================================
  enum Role {
    ADMIN
    USER
    MODERATOR
  }

  enum SortOrder {
    ASC
    DESC
  }

  # ===========================================================
  # INTERFACE — defines a contract.
  # Any type that implements this interface MUST include
  # these fields. Like abstract classes in OOP.
  # ===========================================================
  interface Node {
    id: ID!
  }

  # ===========================================================
  # TYPES — the core objects in your data model.
  # Each field maps 1-to-1 with a resolver or a plain property.
  # ===========================================================

  type User implements Node {
    id:       ID!           # ID is a built-in scalar (serialised as string)
    name:     String!       # String! means the field CANNOT be null
    email:    String!
    role:     Role!         # uses the Role enum defined above
    age:      Int           # Int without ! means this CAN be null
    posts:    [Post!]!      # list of Posts — resolved by a nested resolver
    comments: [Comment!]!
  }

  type Post implements Node {
    id:        ID!
    title:     String!
    body:      String!
    published: Boolean!     # Boolean scalar: true | false
    tags:      [String!]!   # list of non-null strings
    likes:     Int!
    author:    User!        # nested type — resolved by a field resolver
    comments:  [Comment!]!
  }

  type Comment implements Node {
    id:     ID!
    text:   String!
    post:   Post!
    author: User!
  }

  # ===========================================================
  # UNION — a field can return ONE OF many types.
  # Clients must use inline fragments to access specific fields.
  # Use case: a search endpoint that returns mixed result types.
  #
  # Query:
  #   search(term: "graph") {
  #     ... on User  { name email }
  #     ... on Post  { title body }
  #   }
  # ===========================================================
  union SearchResult = User | Post

  # ===========================================================
  # CUSTOM SCALAR — represent any serialisable value.
  # You provide custom serialize/parse logic in resolvers.
  # ===========================================================
  scalar DateTime

  # ===========================================================
  # INPUT TYPES — used as arguments to mutations.
  # You CANNOT use regular types (User, Post) as mutation inputs
  # because they may contain computed/resolved fields.
  # Input types contain only plain scalar values.
  # ===========================================================
  input CreateUserInput {
    name:  String!
    email: String!
    role:  Role!
    age:   Int
  }

  input UpdateUserInput {
    name:  String      # all fields optional — only supplied fields are updated
    email: String
    role:  Role
    age:   Int
  }

  input CreatePostInput {
    title:     String!
    body:      String!
    authorId:  ID!
    tags:      [String!]
    published: Boolean
  }

  input PostsFilterInput {
    published:  Boolean
    authorId:   ID
    tag:        String
    searchTerm: String
  }

  input PaginationInput {
    # Offset-based pagination
    limit:  Int   # how many items to return (default: 10)
    offset: Int   # how many items to skip (default: 0)
  }

  # ===========================================================
  # QUERY — all READ operations go here.
  # These are like REST GET endpoints.
  # Every field on Query must have a matching resolver.
  # ===========================================================
  type Query {

    # ── Single item lookups ──────────────────────────────────
    # Returns null if not found (User is nullable, not User!)
    user(id: ID!): User
    post(id: ID!): Post

    # ── List with optional filtering + pagination ────────────
    users: [User!]!
    posts(
      filter:     PostsFilterInput
      pagination: PaginationInput
      sortOrder:  SortOrder
    ): [Post!]!

    # ── Aggregates ───────────────────────────────────────────
    postCount: Int!

    # ── Search across multiple types (returns the Union) ─────
    search(term: String!): [SearchResult!]!

    # ── The viewer pattern ───────────────────────────────────
    # Returns the currently authenticated user.
    # Reads from context.currentUser (set in server middleware).
    me: User
  }

  # ===========================================================
  # MUTATION — all WRITE operations go here.
  # These are like REST POST / PUT / PATCH / DELETE.
  # Mutations ALWAYS return something — return the modified
  # object so the client can update its cache without re-fetching.
  # ===========================================================
  type Mutation {

    # ── User mutations ───────────────────────────────────────
    createUser(input: CreateUserInput!): User!
    updateUser(id: ID!, input: UpdateUserInput!): User!
    deleteUser(id: ID!): Boolean!     # returns true on success

    # ── Post mutations ───────────────────────────────────────
    createPost(input: CreatePostInput!): Post!
    publishPost(id: ID!): Post!
    likePost(id: ID!): Post!
    deletePost(id: ID!): Boolean!

    # ── Comment mutations ─────────────────────────────────────
    addComment(postId: ID!, authorId: ID!, text: String!): Comment!
    deleteComment(id: ID!): Boolean!
  }
`;

module.exports = { typeDefs };
