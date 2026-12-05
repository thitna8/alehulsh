import { useEffect } from "react";
import Shell from "./components/Shell";
import { handleDeepLinkAction, useAppState } from "./lib/store";
import AppNavigator from "./navigation/AppNavigator";
import { syncDiscreetDocumentMetadata } from "./services/discretion";

function App() {
  const { settings, quickExit } = useAppState();

  useEffect(() => {
    handleDeepLinkAction();
  }, []);

  useEffect(() => {
    syncDiscreetDocumentMetadata(settings.discreetMode || quickExit);
  }, [settings.discreetMode, quickExit]);

  return (
    <Shell>
      <AppNavigator />
    </Shell>
  );
}

export default App;
