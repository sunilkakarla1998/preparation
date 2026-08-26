const pool = require('./connection.js'); 

const fetchData = async () => {
    let query = `
        SELECT * FROM Employee WHERE employee_id = ?
    `
    let [res] = await pool.execute(query, [1]); 
    console.log({res}); 
    return res
}

const insertRecord = async (employee_id, employee_name, employee_salary) => {

    const query = `
        INSERT INTO Employee (employee_id, employee_name, employee_salary) VALUES 
        (?, ?, ?)
    `; 
    let res = await pool.execute(query, [7, 'Added through code', 123456]); 
    console.log({res}); 
    return res; 
}

const ACIDTransaction = async () => {
    let connection = await pool.getConnection(); 

    let query1 = `
        INSERT INTO Employee (employee_id, employee_name, employee_salary)
        VALUES (?, ?, ?); 
    `; 
    let query2 = ` UPDATE Employee SET employee_name = ? WHERE employee_id = ? `;

    try {
         (await connection).beginTransaction(); 
        await connection.execute(query1, [8, 'Added through code', 123456]); 
        await connection.execute(query2, ['Updated through code', 8]); 
        (await connection).commit()   
    } catch (error) {
        console.log("Rollback happened!!!!")
        await connection.rollback(); 
    } finally {
        console.log("Successfuly executed!!!!")
        await connection.release(); 
    }

}

const savepointRollback = async () => {
    const connection = pool.getConnection(); 

    // Start connection 
    (await connection).beginTransaction(); 

    // Update transaction 
    // Query to update transaction

    (await connection).execute(`SAVEPOINT updated_transaction`)

    // UPDATE User 
    // Query update user = res
    if (res.length === 0){
        (await connection).execute('ROLLBACK TO SAVEPOINT updated_transaction')
    }
    (await connection).execute(`RELEASE SAVEPOINT updated_transaction`) 

}

// createData(); 
// insertRecord(); 

ACIDTransaction()


