SELECT * FROM Employee; 

SELECT * FROM Department;

--  GROUP ---
-- Write a query to find the number of employees in each department.-- 
SELECT department_id, count(*) as no_of_employees from Employee GROUP BY department_id; 

-- Write a query to find the total salary paid in each department.-- 
SELECT department_id, SUM(employee_salary) as sum_of_salaries from Employee GROUP BY department_id; 

-- Write a query to find the highest salary in each department.-- 
SELECT department_id, MAX(employee_salary) as highest_salary from Employee GROUP BY department_id ORDER BY highest_salary DESC; 

SELECT department_id, COUNT(*) from Employee WHERE CHAR_LENGTH(employee_name) > 3 GROUP BY department_id; 


-- HAVING -- 
SELECT department_id, MAX(employee_salary) as highest_salary from Employee GROUP BY department_id HAVING highest_salary > 30000; 

SELECT department_id from Employee WHERE employee_salary > 100 GROUP BY department_id HAVING count(*) > 1; 


CREATE TABLE tableName (

id INT auto_increment PRIMARY KEY UNIQUE, 
name VARCHAR(200), 
age INT, 
ph_no INT, 
order_id INT, 
FOREIGN KEY(order_id)
	REFERENCES orders(id)
); 


INSERT tableName (id, name, age, ph_no) VALUES (1, 'Sunil', 20, 9951657526); 

UPDATE tabeName set name = 'Anil' WHERE id = 1; 


---------------------- JUST Pactice/ Can be deleted ---------------------
CREATE TABLE table_a (
	id INT PRIMARY KEY AUTO_INCREMENT, 
    name VARCHAR(200) UNIQUE NOT NULL, 
    current_ts TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, 
    gender ENUM('Male', 'Female', 'TransGender'), 
    dob DATE, 
    salary DECIMAL(12, 2), 
    
	INDEX idx_department_id(department_id), 
    
	FOREIGN KEY (department_id)
    REFERENCES departments(id)
    ON DELETE SET NULL 
    ON UPDATE CASCADE 
    
); 



CREATE INDEX idx_department ON table_a(department_id); 

CREATE TABLE table_a (
	id INT PRIMARY KEY AUTO_INCREMENT, 
    age INT CHECK (age > 10), 
    name VARCHAR(200) NOT NULL, 
    email VARCHAR(300) UNIQUE NOT NULL, 
    current_ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, 
    updated_ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, 
    
    FOREIGN KEY (department_id)
    REFERENCES departments(id) 
    
);

INSERT table_a (id, name) VALUES (1, 'Sunil'); 

ALTER TABLE table_a ADD COLUMN column_a INT; 

ALTER TABLE table_a MODIFY COLUMN column_a DECIMAL(12, 2); 

ALTER TABLE table_a DROP COLUMN column_a; 

ALTER TABLE table_a ADD COLUMN column_b INT; 

ALTER TABLE table_a MODIFY COLUMN column_b DECIMAL(12, 2); 

ALTER TABLE table_a DROP COLUMN column_b; 

UPDATE Employee SET country = 'India' WHERE name LIKE 'Kumar'; 

UPDATE Employee SET id = "123" WHERE name = 'Sunil'; 

DELETE FROM table_a WHERE id = '123'; 

SHOW databases; 

FLUSH PRIVILEGES;

FLUSH PRIVILEGES;

ALTER USER 'root'@'localhost'
IDENTIFIED BY 'March@03';

SELECT employee_name, employee_salary FROm Employee ORDER BY employee_salary ASC LIMIT 1; 

SELECT SUM(employee_salary), COUNT(department_id), department_id from Employee GROUP BY department_id; 

SELECT customer_id, SUM(employee_salary) from Employee GROUP BY customer_id; 

SELECT SUM(order_id), Customer_id FROm Employee GROUP BY Customer_id; 

SELECT SUM(revenue) From Employee Group By ORDER_ID HAVING year = 2025 AND order_status = 'cancelled'; 

SELECT TOP(employee_name) FROM Employee; 

SELECT AVG(salary) from Employee GROUP BY Dpeartment_id ORDER BY AVG(SALARY) DESC LIMIT 1; 

SELECT name, salary from Employee GROUP BY Customer_id HAVING SUM(salary) >= 10000 AND COUNT(*) >= 3 ORDER BY total_amt DESC LIMIT 5; 

SELECT e.name, d.name FROM Employee e INNER JOIN Department d ON e.id = d.employee_id; 

SELECT d.department_name FROM Department d LEFT JOIN Employee e ON d.id = e.department_id WHERE d.id is NULL; 


CREATE INDEX idx_employee_salary ON Employee(employee_salary); 

EXPLAIN ANALYZE SELECT * FROM Employee WHERE employee_salary > 12342; 

SELECT employee_name from Employee WHERE employee_salary BETWEEN 20000 AND 50000; 

SELECT employee_name FROM Employee WHERE employee_id IN (1,5); 

SELECT * FROM Employee e WHERE e.employee_name LIKE '%oh%'; 

SELECT * FROM customers c LEFT JOIN orders o ON c.id = o.customer_id WHERE o.id IS NULL; 

---------------------- INTERVIEW QUESTIONS ---------------------

SELECT MAX(employee_salary) FROM Employee WHERE employee_salary < (SELECT MAX(employee_salary) FROM Employee); 

SELECT employee_salary, employee_name FROM Employee ORDER BY employee_salary DESC LIMIT 1 OFFSET 1; 

SELECT COUNT(department_id) FROM Employee GROUP BY department_id HAVING COUNT(department_id) > 1; 

SELECT e.employee_name as employee_name, e.employee_salary as employee_salary, m.employee_name as manager_name, m.employee_salary as manager_salary FROM Employee e LEFT JOIN Employee m ON e.employee_id = e.department_id WHERE e.employee_salary > m.employee_salary; 

SELECT department_id, MAX(employee_salary) FROM Employee GROUP BY department_id; 

SELECT * FROM Employee; 

-- SELECT c.customer_name FROM Customer c LEFT JOIN order o ON c.id = o.customer_id WHERE o.id IS NULL; 

-- SELECT o.cutomer_id, COUNT(*) from Customer c LEFT JOIN Order o ON c.id = o.customer_id GROUP BY o.cutomer_id HAVING COUNT(o.cutomer_id) > 3; 

SELECT d.department_name FROM Department d LEFT JOIN Employee e ON d.id = e.department_id WHERE d.id is NULL; 

----------------------------
-- CREATE TABLES 
-- Drop existing tables if re-running this script (optional, use with care)
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS customers;

-- ============================
-- DEPARTMENTS
-- ============================
CREATE TABLE CompanyDB.departments (
  id INT PRIMARY KEY,
  department_name VARCHAR(100) NOT NULL
);

INSERT INTO departments (id, department_name) VALUES
(10, 'Engineering'),
(20, 'Sales'),
(30, 'Marketing');

-- ============================
-- EMPLOYEES (self-referencing manager_id)
-- ============================
CREATE TABLE CompanyDB.employees (
  id INT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  department_id INT,
  manager_id INT,
  salary DECIMAL(10,2),
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (manager_id) REFERENCES employees(id)
);

-- Insert managers/rows with no manager first (manager_id NULL),
-- then rows that reference them, since manager_id is a self-FK
INSERT INTO employees (id, name, department_id, manager_id, salary) VALUES
(1, 'Alice', 10, NULL, 90000),
(2, 'Bob', 20, 1, 75000),
(3, 'Carol', NULL, 1, 68000),
(4, 'Dave', 10, 2, 72000);

-- ============================
-- CUSTOMERS
-- ============================
CREATE TABLE CompanyDB.customers (
  id INT PRIMARY KEY,
  name VARCHAR(100) NOT NULL
);

INSERT INTO customers (id, name) VALUES
(1, 'Ramesh'),
(2, 'Sita'),
(3, 'Kiran');

-- ============================
-- ORDERS
-- ============================
CREATE TABLE CompanyDB.orders (
  id INT PRIMARY KEY,
  customer_id INT,
  amount DECIMAL(10,2),
  order_date DATE,
  status VARCHAR(20) DEFAULT 'completed',
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

INSERT INTO orders (id, customer_id, amount, order_date) VALUES
(101, 1, 500.00, '2025-01-15'),
(102, 1, 300.00, '2025-02-10'),
(103, 2, 700.00, '2025-01-22');

-- -----------------------------------------
USE CompanyDB; 
SELECT * FROM employees; 

SELECT * FROM employees e LEFT JOIN departments d ON e.department_id = d.id; 

SELECT * FROM employees e LEFT JOIN departments d ON e.department_id = d.id WHERE e.department_id IS NULL; 

SELECT c.name, o.customer_id, COALESCE(SUM(o.amount), 0) FROM customers c LEFT JOIN orders o ON c.id = o.customer_id GROUP BY o.customer_id, c.name; 



