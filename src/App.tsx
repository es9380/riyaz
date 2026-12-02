import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import PageTransition from "./components/PageTransition";
import Home from "./pages/Home";
import Arena from "./pages/Arena";
import Hub from "./pages/Hub";
import Studio from "./pages/Studio";
import Progress from "./pages/Progress";
import Stage from "./pages/Stage";
import SignIn from "./pages/SignIn";
import Menu from "./pages/Menu";
import { AuthProvider } from "./cloud/auth";

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Layout>
          <PageTransition>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/arena" element={<Arena />} />
              <Route path="/hub/:examId" element={<Hub />} />
              <Route path="/studio" element={<Studio initialSection="all" />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/play/:slug" element={<Stage />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/menu" element={<Menu />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PageTransition>
        </Layout>
      </AuthProvider>
    </HashRouter>
  );
}
