import { useState } from 'react'; 
import {ChildCom} from './Child';

const ParentComp = () => {

    let userData = {
        id: 123, 
        name: 'Sunil', 
        age: 24
    }
    let data = {
        company: 'IBM', 
        strength: 10000
    }

    return (
        <>
         <h1> Here is the Parent Component</h1>
         <ChildCom user={userData} data={data}/>
        </>
    )
}

export default ParentComp; 
