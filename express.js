const express = require('express');
const send = require('send');
const app = express();
app.use(express.json())
app.use(express.urlencoded({extended: true})); 
const path = require('path'); 


app.get('/redirect', (req, res) => {
    // Redirects the browser to Google
    res.redirect('https://www.google.com');
    // res.redirect('/home');                       // Temporary redirect (302)
    // res.redirect(301, 'https://example.com');    // Permanent SEO redirect (301)
    // res.redirect('back');                        // Sends user back to previous page
});

app.get('/send', (req, res) => {
    // Redirects the browser to Google
    res.send('Here is the sending data');
});

app.get('/json', (req, res) => {
    // Redirects the browser to Google
    res.json({ "status": 201, "data": { "name": "Sunil" } });
});

app.get('/status', (req, res) => {
    // Redirects the browser to Google
    // res.status(202).json({"data": 'Status code is sending'});
    res.status(404).json({ "error": "Internal server error" }).end()
});

app.get('/openHtml', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html')); 
})

app.get('/download', (req, res) => {
    res.download(__dirname + '/package.json', 'packageDownloaded.json')
})

app.get('/statusCode', (req, res) => {
    res.sendStatus(401)
})

app.get('/setheader', (req, res) => {
    res.set('content-type', 'application/json')
    res.set('accessToken', '876g87tg87t78g897g87h98')
    res.send("Check response headers, you should get content-type and accessToken")
})

app.get('/setcookie', (req, res) => {
    res.cookie('accessToken', 'adminToken', { token: '9i29i93jdi9u9d', maxAge: 900000, httpOnly: true })
    res.send("accessToken cookie is set")
})

app.get('/clearcookie', (req, res) => {
    res.clearCookie('accessToken')
    res.send("accessToken cookie cleared")
})

app.get('/bodycheck', (req, res) => {
    res.send(req.body)
})

// ---------------------------------------------------------------------------------
app.post('/bodycheck', (req, res) => {
    console.log(req.body);
    res.json(req.body)
}); 

app.post('/sendFormData', (req, res) => {
    let {username, password} = req.body; 
    if(username && password) {
        res.send('User created successfully'); 
    }
}); 

app.get('/html', (req, res) => {
    // Redirects the browser to Google
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hello World</title>
</head>
<body style="background-color: blue; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; font-family: sans-serif;">
    <h1>Hello World</h1>
</body>
</html>`);
});

app.listen(3000, () => console.log('Server running on port 3000'));