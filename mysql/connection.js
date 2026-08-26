const mysql = require('mysql2/promise'); 

const pool = mysql.createPool({
    host: 'localhost',
    password: 'March@03', 
    user: 'root', 
    port: 3306,
    database: 'CompanyDB', 

    connectionLimit: 10, 
    connectTimeout: 10000, 
    waitForConnection: true, 
    queueLimit: 0
}); 

module.exports = pool; 

