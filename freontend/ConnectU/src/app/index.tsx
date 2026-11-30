import {Redirect, useRouter} from "expo-router";
import Onboarding from "@/component/Onboarding";
import {useLogInContext} from "@/context/useLogInContext";

export default function Index() {
  const router = useRouter();
  const {isAuthenticated, isLoading} = useLogInContext();

  if (isLoading) return null;   // still restoring a saved session

  // TEMP: show onboarding at "/" for testing
  return (
      <Redirect href={isAuthenticated ? "/discover" : "/login"}/>
      // <Onboarding
      //     onFinish={result => {
      //       console.log("Onboarding result:", result);
      //       router.replace(isAuthenticated ? "/discover" : "/login");
      //     }}
      // />
  );

  // return <Redirect href={isAuthenticated ? "/discover" : "/login"}/>;
}