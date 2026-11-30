import {useContext} from "react";

import {LoginContext} from "@/context/LogInContext";



export function useLogInContext (){
    const contextLogin = useContext(LoginContext)

    if(!contextLogin){
        throw new Error("useLogInContext must be defined")
    }
    return contextLogin;
}