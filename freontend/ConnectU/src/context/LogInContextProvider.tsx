import {LoginContext} from "@/context/LogInContext";
import {useState} from "react";


interface LogInContextProps {
    children?: React.ReactNode;
}


export const LoginContextProvider = ({children}: LogInContextProps) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    //TODO : Handle backend Authentication

    function loginHandler(){
       //TODO : Superbase authentication : tell backend you want to start a session
        setIsAuthenticated(true);
    }

    function logoutHandler(){
        //TODO : Superbase authentication tell back end you are done with this session
        setIsAuthenticated(false);
    }

    return (
        <LoginContext.Provider
            value={{
                isAuthenticated,
                login: loginHandler,
                logout: logoutHandler,
            }}
        >
            {children}
        </LoginContext.Provider>
    );
};