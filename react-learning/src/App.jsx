import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './App.css'
import TestCom from './test/test'
import ParentComp from './test/Parent'
import FormComp from './test/Form'
import AxiosComp from './test/Axios'
import RouterComp from './test/Router'
import LinkComp from './test/Link'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      {/* <TestCom></TestCom> */}
      {/* <ParentComp/> */}
      {/* <FormComp/> */}
      {/* <AxiosComp/> */}
      {/* <RouterComp/> */}
      <LinkComp/>
    </>
  )
}

export default App
