import { HashRouter, Routes, Route } from "react-router-dom";

function Placeholder({ name }: { name: string }) {
  return (
    <div style={{ padding: "100px 20px", maxWidth: 1060, margin: "0 auto" }}>
      <h1>{name}</h1>
      <p style={{ color: "var(--ink-2)", marginTop: 8 }}>
        This page will be built in the next phase.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Placeholder name="Home" />} />
        <Route path="/arena" element={<Placeholder name="Exams" />} />
        <Route path="/hub/:examId" element={<Placeholder name="Exam Hub" />} />
        <Route path="/studio" element={<Placeholder name="Drills & Warm-ups" />} />
        <Route path="/vocab" element={<Placeholder name="Vocabulary" />} />
        <Route path="/progress" element={<Placeholder name="Progress" />} />
        <Route path="/play/:slug" element={<Placeholder name="Stage" />} />
      </Routes>
    </HashRouter>
  );
}
