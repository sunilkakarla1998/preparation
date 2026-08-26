import { useEffect, useState } from "react";

const FormComp = () => {

    const [email, setEmail] = useState(''); 
    const [password, setPassword] = useState(''); 

    const handleSumbit = (event) => {
        event.preventDefault(); 

        console.log({email, password}); 
    }; 

    useEffect(() => {
        console.log("UseEffect is called")
    }, [])

    return (
        <>
            <form onSubmit={handleSumbit}>
                <input id="email" type="text" value={email} onChange={(e) => setEmail(e.target.value)}></input>
                <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}></input>
                <button type="submit">Submit</button>
            </form>
        </>
    )

}

export default FormComp; 