// =============================================================
// queries.js — All GraphQL queries and mutations you can run
// =============================================================
// PASTE THESE into the Apollo Sandbox at:
//   http://localhost:4000/graphql
//
// Or send via curl:
//   curl -X POST http://localhost:4000/graphql \
//     -H "Content-Type: application/json" \
//     -d '{ "query": "{ users { id name } }" }'
//
// Or with auth header:
//   curl -X POST http://localhost:4000/graphql \
//     -H "Content-Type: application/json" \
//     -H "Authorization: Bearer user-1-token" \
//     -d '{ "query": "{ me { name role } }" }'
// =============================================================


// =============================================================
// 1. BASIC QUERY — fetch all users
// =============================================================
// Only the fields you list are returned — no over-fetching.
// The server NEVER sends fields you did not ask for.

const GET_USERS = `
  query GetUsers {
    users {
      id
      name
      email
      role
    }
  }
`;


// =============================================================
// 2. QUERY WITH ARGUMENTS — fetch a single user by ID
// =============================================================
// Arguments are passed inside parentheses on the field.
// Returns null (not an error) when not found.

const GET_USER = `
  query GetUser {
    user(id: "1") {
      id
      name
      email
      role
      age
    }
  }
`;


// =============================================================
// 3. NESTED QUERY — fetch user WITH their posts
// =============================================================
// GraphQL resolves nested types automatically.
// Post.author and User.posts field resolvers handle this.
// The server makes exactly the data-fetching calls needed —
// no extra round-trips from the client.

const GET_USER_WITH_POSTS = `
  query GetUserWithPosts {
    user(id: "1") {
      name
      email
      posts {
        id
        title
        published
        likes
        comments {
          text
          author { name }
        }
      }
    }
  }
`;


// =============================================================
// 4. QUERY WITH VARIABLES — reusable parameterised query
// =============================================================
// Variables ($id) are declared on the operation and passed
// separately as a JSON object — they are never interpolated
// into the query string (prevents injection attacks).
//
// Variables JSON:  { "id": "2" }

const GET_USER_BY_ID = `
  query GetUserById($id: ID!) {
    user(id: $id) {
      id
      name
      email
    }
  }
`;


// =============================================================
// 5. FILTERED LIST QUERY — posts with filter + pagination
// =============================================================
// Variables JSON:
// {
//   "filter":     { "published": true, "tag": "graphql" },
//   "pagination": { "limit": 2, "offset": 0 },
//   "sortOrder":  "DESC"
// }

const GET_POSTS_FILTERED = `
  query GetPosts(
    $filter:     PostsFilterInput
    $pagination: PaginationInput
    $sortOrder:  SortOrder
  ) {
    posts(filter: $filter, pagination: $pagination, sortOrder: $sortOrder) {
      id
      title
      published
      tags
      likes
      author {
        name
      }
    }
  }
`;


// =============================================================
// 6. MULTIPLE FIELDS IN ONE QUERY — batch multiple reads
// =============================================================
// One HTTP request, multiple fields resolved in parallel.
// This is one of GraphQL's biggest advantages over REST.

const DASHBOARD_QUERY = `
  query Dashboard {
    postCount
    users {
      id
      name
      role
    }
    posts(filter: { published: true }) {
      id
      title
      likes
    }
  }
`;


// =============================================================
// 7. ALIASES — request the same field twice with different args
// =============================================================
// Without aliases, two fields with the same name would conflict.
// Aliases rename the field in the response.

const GET_TWO_USERS = `
  query GetTwoUsers {
    alice: user(id: "1") {
      name
      email
    }
    bob: user(id: "2") {
      name
      email
    }
  }
`;


// =============================================================
// 8. FRAGMENTS — reusable field selections
// =============================================================
// Declare once, use many times. Keeps queries DRY.
// Especially useful in Apollo Client for cache normalisation.

const POST_FRAGMENT = `
  fragment PostFields on Post {
    id
    title
    published
    likes
    tags
  }
`;

const GET_POSTS_WITH_FRAGMENT = `
  ${POST_FRAGMENT}

  query GetPostsWithFragment {
    posts {
      ...PostFields
      author {
        name
      }
    }
  }
`;


// =============================================================
// 9. INLINE FRAGMENTS — for UNION types (SearchResult)
// =============================================================
// When a field returns a Union, use inline fragments to access
// the type-specific fields. __typename tells you which type
// each item resolved to.

const SEARCH = `
  query Search($term: String!) {
    search(term: $term) {
      __typename
      ... on User {
        id
        name
        email
      }
      ... on Post {
        id
        title
        published
      }
    }
  }
`;
// Variables JSON:  { "term": "graphql" }


// =============================================================
// 10. THE VIEWER / ME PATTERN — authenticated query
// =============================================================
// Send header:  Authorization: Bearer user-1-token

const GET_ME = `
  query Me {
    me {
      id
      name
      email
      role
      posts {
        title
        published
      }
    }
  }
`;


// =============================================================
// 11. CREATE USER MUTATION
// =============================================================
// Mutations are defined on the Mutation type in schema.js.
// Always request the created object back — Apollo Client uses
// it to update the cache so the UI reflects the new data
// without an extra fetch.
//
// Variables JSON:
// {
//   "input": {
//     "name":  "Dave",
//     "email": "dave@example.com",
//     "role":  "USER",
//     "age":   28
//   }
// }

const CREATE_USER = `
  mutation CreateUser($input: CreateUserInput!) {
    createUser(input: $input) {
      id
      name
      email
      role
    }
  }
`;


// =============================================================
// 12. UPDATE USER MUTATION
// =============================================================
// Variables JSON:  { "id": "1", "input": { "age": 31 } }
// Only the supplied fields are changed — others are untouched.

const UPDATE_USER = `
  mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      id
      name
      email
      role
      age
    }
  }
`;


// =============================================================
// 13. CREATE POST MUTATION
// =============================================================
// Variables JSON:
// {
//   "input": {
//     "title":     "My New Post",
//     "body":      "Post content here...",
//     "authorId":  "1",
//     "tags":      ["new", "test"],
//     "published": false
//   }
// }

const CREATE_POST = `
  mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      id
      title
      published
      tags
      author {
        name
      }
    }
  }
`;


// =============================================================
// 14. PUBLISH POST MUTATION
// =============================================================
// Variables JSON:  { "id": "3" }

const PUBLISH_POST = `
  mutation PublishPost($id: ID!) {
    publishPost(id: $id) {
      id
      title
      published
    }
  }
`;


// =============================================================
// 15. LIKE POST MUTATION
// =============================================================
// Variables JSON:  { "id": "1" }

const LIKE_POST = `
  mutation LikePost($id: ID!) {
    likePost(id: $id) {
      id
      title
      likes
    }
  }
`;


// =============================================================
// 16. ADD COMMENT MUTATION
// =============================================================
// Variables JSON:  { "postId": "1", "authorId": "2", "text": "Great!" }

const ADD_COMMENT = `
  mutation AddComment($postId: ID!, $authorId: ID!, $text: String!) {
    addComment(postId: $postId, authorId: $authorId, text: $text) {
      id
      text
      author { name }
      post   { title }
    }
  }
`;


// =============================================================
// 17. DELETE MUTATIONS
// =============================================================

const DELETE_POST = `
  mutation DeletePost($id: ID!) {
    deletePost(id: $id)
  }
`;

const DELETE_COMMENT = `
  mutation DeleteComment($id: ID!) {
    deleteComment(id: $id)
  }
`;


// =============================================================
// 18. INTROSPECTION — query the schema itself
// =============================================================
// GraphQL exposes its entire schema through introspection.
// Apollo Sandbox uses this to show you autocomplete + docs.
// In production, disable introspection for security:
//   new ApolloServer({ introspection: false })

const INTROSPECT_TYPES = `
  query IntrospectTypes {
    __schema {
      types {
        name
        kind
        description
      }
    }
  }
`;

const INTROSPECT_POST_TYPE = `
  query IntrospectPost {
    __type(name: "Post") {
      name
      fields {
        name
        type {
          name
          kind
        }
        description
      }
    }
  }
`;


// =============================================================
// EXPORT — so you can import these in tests or other scripts
// =============================================================
module.exports = {
    GET_USERS,
    GET_USER,
    GET_USER_WITH_POSTS,
    GET_USER_BY_ID,
    GET_POSTS_FILTERED,
    DASHBOARD_QUERY,
    GET_TWO_USERS,
    GET_POSTS_WITH_FRAGMENT,
    SEARCH,
    GET_ME,
    CREATE_USER,
    UPDATE_USER,
    CREATE_POST,
    PUBLISH_POST,
    LIKE_POST,
    ADD_COMMENT,
    DELETE_POST,
    DELETE_COMMENT,
    INTROSPECT_TYPES,
    INTROSPECT_POST_TYPE,
};
