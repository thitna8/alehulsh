import { useEffect } from "react";
import Shell from "./components/Shell";
import { handleDeepLinkAction } from "./lib/store";
import AppNavigator from "./navigation/AppNavigator";

function App() {
  useEffect(() => {
    handleDeepLinkAction();
  }, []);

  return (
    <Shell>
      <AppNavigator />
    </Shell>
  );
}

export default App;
