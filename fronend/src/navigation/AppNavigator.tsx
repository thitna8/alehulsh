import { useAppState } from "../lib/store";
import Login from "../components/Login";
import OnboardingScreen from "../screens/user/OnboardingScreen";
import HomeScreen from "../screens/user/HomeScreen";
import SOSScreen from "../screens/user/SOSScreen";
import ContactsScreen from "../screens/user/ContactsScreen";
import SupportScreen from "../screens/user/SupportScreen";
import LearnScreen from "../screens/user/LearnScreen";
import CoachScreen from "../screens/user/CoachScreen";
import AccountScreen from "../screens/user/AccountScreen";
import WorkerDashboard from "../screens/worker/WorkerDashboard";
import IncomingRequestScreen from "../screens/worker/IncomingRequestScreen";
import ActiveRequestScreen from "../screens/worker/ActiveRequestScreen";
import EarningsScreen from "../screens/worker/EarningsScreen";
import AdminDashboard from "../screens/admin/AdminDashboard";

export default function AppNavigator() {
  const { role, screen, workerTab, onboarded } = useAppState();

  if (role === "admin") {
    return <AdminDashboard />;
  }

  if (role === "worker") {
    switch (workerTab) {
      case "incoming":
        return <IncomingRequestScreen />;
      case "active":
        return <ActiveRequestScreen />;
      case "earnings":
        return <EarningsScreen />;
      case "dashboard":
      default:
        return <WorkerDashboard />;
    }
  }

  // Woman / User role
  if (!onboarded || screen === "onboarding") {
    return <OnboardingScreen />;
  }

  switch (screen) {
    case "login":
      return <Login standaloneScreen />;
    case "request-status":
      return <SOSScreen />;
    case "contacts":
      return <ContactsScreen />;
    case "support":
      return <SupportScreen />;
    case "learn":
    case "lesson":
      return <LearnScreen />;
    case "coach":
      return <CoachScreen />;
    case "account":
      return <AccountScreen />;
    case "home":
    default:
      return <HomeScreen />;
  }
}
