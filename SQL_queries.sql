CREATE database CompanyDB;

use CompanyDB;

CREATE TABLE Department (
	department_id INT PRIMARY KEY, 
    department_name VARCHAR(100), 
    department_area VARCHAR(100)
)

SELECT * FROM Department;

CREATE TABLE Employee (
	employee_id INT PRIMARY KEY,
    employee_name VARCHAR(100), 
    employee_salary DECIMAL(10,2), 
    department_id INT, 
    manager_id INT,
    
    FOREIGN KEY (department_id)
		REFERENCES Department(department_id),
        
	FOREIGN KEY (manager_id)
		REFERENCES Employee(employee_id)
);


CREATE TABLE Project (
	project_id INT, 
    project_name VARCHAR(100)
);

ALTER TABLE Project 
ADD PRIMARY KEY (project_id);

CREATE TABLE EmployeeProject (
	employee_id INT,
    project_id INT,
    
    PRIMARY KEY (employee_id, project_id),
    
    FOREIGN KEY (employee_id)
		REFERENCES Employee(employee_id), 
	FOREIGN KEY (project_id)
		REFERENCES Project(project_id)
);

INSERT INTO Department VALUES 
(1, 'Engineering', 'ISL'), 
(2, 'HR', 'ASL'), 
(3, 'Finance', 'ESL'), 
(4, 'Sales', 'QSL');


INSERT INTO Employee VALUES 
(1, 'John', 30000, 1, null), 
(2, 'Smith', 45000, 1, 1), 
(3, 'Alice', 12000, 2, 1), 
(4, 'Bob', 34000, 3, 2), 
(5, 'Kevin', 12890, 4, 2);

INSERT INTO Employee (employee_id, employee_name, employee_salary, department_id, manager_id) VALUES (6, 'John', 23440, 1, 1); 

SELECT * from Employee; 

SELECT * FROM Department; 


INSERT INTO Project VALUES
(101, 'CRM'), 
(201, 'Mobile App'), 
(301, 'AI Platform');

INSERT INTO EmployeeProject VALUES 
(1, 101), 
(1, 201), 
(2, 301), 
(2, 101), 
(3, 201);


SELECT * from Department WHERE department_id > 2; 

SELECT * FROM Department WHERE department_id BETWEEN 1 AND 2; 

SELECT * FROM Employee ORDER BY employee_salary DESC;

SELECT * FROM Employee; 

SELECT * FROM Department; 

SELECT DISTINCT manager_id from Employee;

SELECT manager_id, COUNT(*) as employees_count_under_manager from Employee GROUP BY manager_id; 

SELECT manager_id, SUM(employee_salary) from Employee GROUP BY manager_id; 

SELECT manager_id, SUM(employee_salary), COUNT(employee_salary) from Employee GROUP BY manager_id; 

SELECT SUM(employee_salary) as salary from Employee WHERE manager_id = 1; 

SELECT manager_id, SUM(employee_salary) from Employee GROUP BY manager_id HAVING SUM(employee_salary) > 40000; 

SELECT manager_id and department_id from Employee GROUP BY manager_id and department_id; 

SELECT * FROM Employee e RIGHT JOIN Department d ON e.department_id = d.department_id;  

SELECT employee_id, employee_name from Employee e INNER JOIN Department d ON e.department_id = d.department_id; 

INSERT INTO Department VALUES 
(5, 'Management', 'WSL'), 
(6, 'Physics', 'QSL');


SELECT * from Employee e INNER JOIN Department d ON e.department_id = d.department_id; 

SELECT * from Employee e LEFT JOIN Department d ON e.department_id = d.department_id; 

SELECT * from Department d INNER JOIN Employee e ON d.department_id = e.department_id; # INNER JOIN 

SELECT * from Department d LEFT JOIN Employee e ON d.department_id = e.department_id; # INNER JOIN 

SELECT * from Department d LEFT JOIN Employee e ON d.department_id = e.department_id WHERE e.department_id IS NULL; # Left join excluding INNER JOIN SLECT 

 


SELECT * FROM Employee; 

ALTER TABLE Employee MODIFY department_id INT NOT NULL; 




