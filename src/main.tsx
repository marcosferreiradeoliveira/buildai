import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { startFirebaseAnalytics } from "./lib/firebaseClient";
import "./index.css";

void startFirebaseAnalytics();

createRoot(document.getElementById("root")!).render(<App />);
