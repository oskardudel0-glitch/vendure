import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Chat from "@/pages/Chat";
import Nav from "@/components/Nav";
import { Toaster } from "sonner";

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-background text-foreground sorae-grain relative">
      <Nav />
      <main className="relative z-10">{children}</main>
      <Toaster theme="dark" position="bottom-right" />
    </div>
  );
}

export default function App() {
  return (
    <div className="App dark">
      <BrowserRouter>
        <Shell>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/chat" element={<Chat />} />
          </Routes>
        </Shell>
      </BrowserRouter>
    </div>
  );
}
