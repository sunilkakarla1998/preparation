// =============================================================
// resolvers.js — GraphQL Resolvers
// =============================================================
// A resolver is a FUNCTION that returns the data for one field.
// Every field in your schema can have a resolver.
//
// Resolver signature:
//   fieldName(parent, args, context, info) { ... }
//
//   parent  — the result of the PARENT resolver
//             (used in nested/field resolvers like Post.author)
//   args    — arguments passed from the query  { id: "1" }
//   context — shared data across all resolvers:
//             auth user, DB connection, DataLoader, etc.
//   info    — AST metadata about the query (rarely needed)
//
// RESOLVER MAP STRUCTURE:
//   Query    → all read operations
//   Mutation → all write operations
//   Type     → field-level resolvers (e.g. Post.author)
// =============================================================

const { users, posts, comments, generateId } = require('./db');
const { GraphQLScalarType, Kind } = require('graphql');

// =============================================================
// CUSTOM SCALAR — DateTime
// =============================================================
// Scalars handle serialisation between JS values and the wire.
// serialize  : JS value → sent to client (JSON)
// parseValue : client variable → JS value
// parseLiteral: hardcoded literal in query → JS value
// =============================================================
const DateTimeScalar = new GraphQLScalarType({
    name: 'DateTime',
    description: 'ISO-8601 date-time string',
    // Called when the server SENDS the value to the client
    serialize(value) {
        return new Date(value).toISOString();
    },
    // Called when the client sends a VARIABLE  { "date": "2024-01-15" }
    parseValue(value) {
        return new Date(value);
    },
    // Called when the client hardcodes a literal in the query
    // query { posts(after: "2024-01-15") }
    parseLiteral(ast) {
        if (ast.kind === Kind.STRING) return new Date(ast.value);
        return null;
    },
});

// =============================================================
// RESOLVERS
// =============================================================
const resolvers = {

    // Register the custom scalar
    DateTime: DateTimeScalar,

    // ===========================================================
    // QUERY RESOLVERS — handle all read operations
    // ===========================================================
    Query: {

        // ── user(id: "1") ─────────────────────────────────────
        // Simple lookup by ID.
        // Returns null (not an error) when item is not found —
        // the schema declared this field as  user: User  (nullable).
        user(_, { id }) {
            return users.find(u => u.id === id) || null;
        },

        // ── post(id: "1") ──────────────────────────────────────
        post(_, { id }) {
            return posts.find(p => p.id === id) || null;
        },

        // ── users — return all users ───────────────────────────
        users() {
            return users;
        },

        // ── posts — filtering + sorting + pagination ───────────
        // Demonstrates how args.filter / args.pagination / args.sortOrder
        // map to the input types defined in schema.js.
        posts(_, { filter, pagination, sortOrder }) {
            let result = [...posts];

            // ── Apply filter ────────────────────────────────────
            if (filter) {
                // Boolean filter: posts(filter: { published: true })
                if (filter.published !== undefined && filter.published !== null) {
                    result = result.filter(p => p.published === filter.published);
                }
                // Filter by author: posts(filter: { authorId: "1" })
                if (filter.authorId) {
                    result = result.filter(p => p.authorId === filter.authorId);
                }
                // Filter by tag: posts(filter: { tag: "graphql" })
                if (filter.tag) {
                    result = result.filter(p => p.tags.includes(filter.tag));
                }
                // Full-text search on title + body
                if (filter.searchTerm) {
                    const term = filter.searchTerm.toLowerCase();
                    result = result.filter(p =>
                        p.title.toLowerCase().includes(term) ||
                        p.body.toLowerCase().includes(term)
                    );
                }
            }

            // ── Apply sort ──────────────────────────────────────
            if (sortOrder === 'DESC') {
                result = result.reverse();
            }

            // ── Apply pagination ────────────────────────────────
            if (pagination) {
                const limit  = pagination.limit  ?? 10;
                const offset = pagination.offset ?? 0;
                result = result.slice(offset, offset + limit);
            }

            return result;
        },

        // ── postCount — aggregate query ────────────────────────
        postCount() {
            return posts.length;
        },

        // ── search — returns a UNION type (User | Post) ────────
        // The client must use inline fragments to access fields:
        //   search(term: "alice") {
        //     __typename
        //     ... on User { name email }
        //     ... on Post { title body }
        //   }
        search(_, { term }) {
            const t = term.toLowerCase();

            const matchedUsers = users.filter(u =>
                u.name.toLowerCase().includes(t) ||
                u.email.toLowerCase().includes(t)
            );
            const matchedPosts = posts.filter(p =>
                p.title.toLowerCase().includes(t) ||
                p.body.toLowerCase().includes(t)
            );

            // Mix both types into one array — GraphQL resolves
            // which type each item is via __resolveType (below)
            return [...matchedUsers, ...matchedPosts];
        },

        // ── me — the "viewer" pattern ──────────────────────────
        // context.currentUser is set in the server's context function.
        // Returns null when the request is unauthenticated.
        me(_, __, context) {
            return context.currentUser || null;
        },
    },

    // ===========================================================
    // MUTATION RESOLVERS — handle all write operations
    // ===========================================================
    Mutation: {

        // ── createUser ─────────────────────────────────────────
        // input maps to CreateUserInput defined in schema.js.
        // Always return the created object so Apollo Client can
        // update its cache without a separate re-fetch.
        createUser(_, { input }) {
            // Validate uniqueness (production: do this in DB layer)
            const exists = users.find(u => u.email === input.email);
            if (exists) {
                // Throwing an error surfaces it in the `errors` array
                // in the GraphQL response — not as an HTTP 500.
                throw new Error(`User with email "${input.email}" already exists`);
            }

            const newUser = {
                id:   generateId(),
                name: input.name,
                email: input.email,
                role: input.role,
                age:  input.age ?? null,
            };

            users.push(newUser);
            return newUser;
        },

        // ── updateUser ─────────────────────────────────────────
        // Partial update — only the fields supplied in `input` change.
        updateUser(_, { id, input }) {
            const index = users.findIndex(u => u.id === id);
            if (index === -1) throw new Error(`User ${id} not found`);

            // Spread existing user, then override with supplied fields.
            // Fields not in `input` remain unchanged.
            users[index] = { ...users[index], ...input };
            return users[index];
        },

        // ── deleteUser ─────────────────────────────────────────
        deleteUser(_, { id }) {
            const index = users.findIndex(u => u.id === id);
            if (index === -1) throw new Error(`User ${id} not found`);
            users.splice(index, 1);
            return true;  // schema says  deleteUser: Boolean!
        },

        // ── createPost ─────────────────────────────────────────
        createPost(_, { input }) {
            const author = users.find(u => u.id === input.authorId);
            if (!author) throw new Error(`Author ${input.authorId} not found`);

            const newPost = {
                id:        generateId(),
                title:     input.title,
                body:      input.body,
                authorId:  input.authorId,
                published: input.published ?? false,
                tags:      input.tags ?? [],
                likes:     0,
            };

            posts.push(newPost);
            return newPost;
        },

        // ── publishPost ────────────────────────────────────────
        publishPost(_, { id }) {
            const post = posts.find(p => p.id === id);
            if (!post) throw new Error(`Post ${id} not found`);
            post.published = true;
            return post;
        },

        // ── likePost ───────────────────────────────────────────
        likePost(_, { id }) {
            const post = posts.find(p => p.id === id);
            if (!post) throw new Error(`Post ${id} not found`);
            post.likes += 1;
            return post;
        },

        // ── deletePost ─────────────────────────────────────────
        deletePost(_, { id }) {
            const index = posts.findIndex(p => p.id === id);
            if (index === -1) throw new Error(`Post ${id} not found`);
            posts.splice(index, 1);
            return true;
        },

        // ── addComment ─────────────────────────────────────────
        addComment(_, { postId, authorId, text }) {
            if (!posts.find(p => p.id === postId))
                throw new Error(`Post ${postId} not found`);
            if (!users.find(u => u.id === authorId))
                throw new Error(`User ${authorId} not found`);

            const newComment = { id: generateId(), text, postId, authorId };
            comments.push(newComment);
            return newComment;
        },

        // ── deleteComment ──────────────────────────────────────
        deleteComment(_, { id }) {
            const index = comments.findIndex(c => c.id === id);
            if (index === -1) throw new Error(`Comment ${id} not found`);
            comments.splice(index, 1);
            return true;
        },
    },

    // ===========================================================
    // FIELD RESOLVERS — resolve nested/related fields on types
    // ===========================================================
    // These run ONLY when the client actually requests that field.
    // If a query asks for  { posts { title } }  and NOT  { posts { author { name } } }
    // then Post.author resolver NEVER runs — no wasted work.
    //
    // `parent` here is the resolved Post/User/Comment object
    // returned by the Query resolver above.
    // ===========================================================

    Post: {
        // Resolve Post.author — find the User whose id matches post.authorId
        // parent = the Post object
        author(parent) {
            return users.find(u => u.id === parent.authorId);
        },
        // Resolve Post.comments — find all comments for this post
        comments(parent) {
            return comments.filter(c => c.postId === parent.id);
        },
    },

    User: {
        // Resolve User.posts — find all posts by this user
        posts(parent) {
            return posts.filter(p => p.authorId === parent.id);
        },
        // Resolve User.comments
        comments(parent) {
            return comments.filter(c => c.authorId === parent.id);
        },
    },

    Comment: {
        // Resolve Comment.post
        post(parent) {
            return posts.find(p => p.id === parent.postId);
        },
        // Resolve Comment.author
        author(parent) {
            return users.find(u => u.id === parent.authorId);
        },
    },

    // ===========================================================
    // UNION TYPE RESOLVER — __resolveType
    // ===========================================================
    // GraphQL needs to know which concrete type an object is
    // when the field returns a Union (SearchResult = User | Post).
    // Check a unique field to determine the type name.
    // ===========================================================
    SearchResult: {
        __resolveType(obj) {
            // Posts have a `title` field; Users have a `name` field
            if (obj.title !== undefined) return 'Post';
            if (obj.name  !== undefined) return 'User';
            return null;
        },
    },
};

module.exports = { resolvers };
