import {createContext} from "react";
import {LoginInterfaceProps} from "@/insterface/loginInterface";



export const LoginContext = createContext<LoginInterfaceProps | null>(null)