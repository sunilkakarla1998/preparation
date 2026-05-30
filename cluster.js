const cluster = require("cluster");
const os = require("os");

if (cluster.isPrimary) {
    const cpus = os.cpus().length;
    console.log(cpus);

    for (let i = 0; i < cpus; i++){
        cluster.fork();
    }
}
else {
    const express = require("express");
    const app = express();
    app.get("/", (req, res) => {
            res.send(`Worker ${process.pid}`);
        });

    app.listen(3000);
}

