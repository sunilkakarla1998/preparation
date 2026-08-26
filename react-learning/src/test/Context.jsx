import { createContext, useContext } from "react";

const createComp = () => {

    let UserContext = new createContext(); 
    let user = {
        id: 9787, 
        name: 'Nagesh'
    }; 

    return (
        <>
            <UserContext.provider value={user}> 
                <useComp />
            </UserContext.provider>
        </>
    )
}; 

const useComp = () => {

    let user = useContext(UserContext); 
    console.log(user); 
}

export {
    createComp, 
    useComp
}
