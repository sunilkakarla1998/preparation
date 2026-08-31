// =============================================================
// index.js — Apollo Server + Express setup
// =============================================================
// Apollo Server v4/v5 no longer bundles an HTTP server.
// You must integrate it with an HTTP framework (Express here).
//
// REQUEST FLOW:
//   Client → POST /graphql
//           → expressMiddleware (parses body)
//           → Apollo Server (validates query against schema)
//           → Resolver functions run
//           → JSON response with { data, errors }
// =============================================================

const express              = require('express');
const { ApolloServer }     = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');

const { typeDefs }  = require('./schema');
const { resolvers } = require('./resolvers');

// In-memory DB — in production swap with real DB clients
const { users } = require('./db');

async function startServer() {

    const app = express();

    // ── Parse JSON bodies ────────────────────────────────────
    // Must come BEFORE expressMiddleware so Apollo can read the body.
    app.use(express.json());

    // ── Create Apollo Server ─────────────────────────────────
    const server = new ApolloServer({
        typeDefs,
        resolvers,

        // formatError: customise error shape before it reaches the client.
        // Use this to hide internal details in production.
        formatError(formattedError) {
            // In production, never expose stack traces to clients
            if (process.env.NODE_ENV === 'production') {
                return {
                    message: formattedError.message,
                    code:    formattedError.extensions?.code,
                };
            }
            // In development, return the full error for easier debugging
            return formattedError;
        },
    });

    // Apollo Server v4+ requires you to call start() before using it
    await server.start();

    // ── Mount GraphQL at /graphql ────────────────────────────
    app.use(
        '/graphql',
        expressMiddleware(server, {
            // context: runs on EVERY request.
            // Return an object that all resolvers can access via
            // their third argument: resolver(parent, args, context)
            //
            // Use context for:
            //   - Auth: decode JWT, set context.currentUser
            //   - DB connections / DataLoader instances
            //   - Request metadata (IP, headers)
            context: async ({ req }) => {
                // ── Simple auth simulation ────────────────────
                // In production: verify a real JWT here.
                // Authorization: Bearer <token>
                const token = req.headers.authorization?.replace('Bearer ', '') || '';

                // Simulate finding a user from a token
                // In production: jwt.verify(token, SECRET) → decoded.userId → DB lookup
                let currentUser = null;
                if (token === 'user-1-token') {
                    currentUser = users.find(u => u.id === '1');
                } else if (token === 'user-2-token') {
                    currentUser = users.find(u => u.id === '2');
                }

                return {
                    currentUser,            // available as context.currentUser in all resolvers
                    requestedAt: new Date(),
                };
            },
        })
    );

    // ── Health check endpoint ────────────────────────────────
    app.get('/health', (_, res) => res.json({ status: 'ok' }));

    const PORT = process.env.PORT || 4000;
    app.listen(PORT, () => {
        console.log(`\n🚀 GraphQL server ready`);
        console.log(`   Endpoint  : http://localhost:${PORT}/graphql`);
        console.log(`   Sandbox   : http://localhost:${PORT}/graphql  (open in browser)`);
        console.log(`   Health    : http://localhost:${PORT}/health\n`);
    });
}

startServer().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
