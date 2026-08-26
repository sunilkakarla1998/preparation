let express = require('express'); 
let app = express();
app.use(express.json())
let apolloServer = require('@apollo/server'); 
// let expressMiddleware = require('@apollo/server/express4')

let typeDef = `#graphql`

let resolvers = {

}

let server = new apolloServer({
    typeDef, 
    resolvers
})

app.get('/', (req, res) => {
    res.send("Its working"); 
})

app.listen(3000, () => {
    console.log("Server is running at 3000 port")
})