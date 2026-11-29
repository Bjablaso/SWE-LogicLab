import { Redirect } from "expo-router";
import {useLogInContext} from "@/context/useLogInContext";

export default function Index() {
  const{isAuthenticated} = useLogInContext()
  return <Redirect href={isAuthenticated ? "/discover" : "/login"}/>;
}