import { useState } from 'react'; 


const TestCom = () => {

    let [count, setCount] = useState(0); 
    
    return (
        {count} && <>
             <h1>Here is the Count iNformation</h1>
             <button onClick={() => setCount(count+1)} >Click here</button>   
             <h3>Count is here {count}</h3>
        </>
    )
}

export default TestCom; 