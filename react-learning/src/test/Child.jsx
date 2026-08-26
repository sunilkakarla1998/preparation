import { useState } from "react";

const ChildCom = ({user}) => {

    return (
        <>
            <h1>Here I am accesing Child component</h1>    
            <p1> And here is the prop information : {JSON.stringify(user)}</p1>
        </>
    )
}

export {ChildCom}; 
