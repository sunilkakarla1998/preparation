import{ BrowserRouter, Routes, Route, Link } from 'react-router-dom'; 
import FormComp from './Form';
import TestCom from './test';

const RouterComp = () => {

    return (
        <>

            <h1>Helloooooo</h1>

            <BrowserRouter>
                <Routes>
                    <Route
                    path='/'
                    route={<FormComp/>}
                    />
                    <Route
                    path='/test'
                    route={<TestCom/>}
                    />
                </Routes>
            </BrowserRouter>
        </>
    )

}

export default RouterComp; 
