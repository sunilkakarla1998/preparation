import { useState, useEffect, useMemo } from "react";
import axios from 'axios'; 

const AxiosComp = () => {

    const [todos, setTodos] = useState([]); 

    useEffect(() => {

        const todoFun = async () => {
            const {data: todosResp} = await axios.get('https://jsonplaceholder.typicode.com/todos'); 
            console.log(todosResp.map((e) => e.id)); 
            setTodos((prev) => [...prev, ...todosResp]); 
        }
        todoFun(); 

    }, []); 

    const useMemoFun = useMemo(() => {
        console.log("useMemo Function"); 

        return todos.filter((id) => id > 2); 
    }, [])

    return (
        <>
            <h1>Find todos data here : </h1> 
            {todos.length > 0 && todos.map((todo) => <div key={todo.id}>{todo.title}</div>)} 
        </>
    )
}

export default AxiosComp; 