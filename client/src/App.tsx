import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { BarChart3, Dumbbell } from "lucide-react";
import WorkoutPage from "./pages/WorkoutPage";
import ExerciseModePage from "./pages/ExerciseModePage";
import StatsPage from "./pages/StatsPage";
import Toaster from "./components/Toaster";

const NAV_ITEMS = [
  { to: "/", label: "Workout", icon: Dumbbell },
  { to: "/stats", label: "Stats", icon: BarChart3 },
] as const;

export default function App() {
  const { pathname } = useLocation();
  const isExerciseMode = pathname.startsWith("/exercise/");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-surface text-text-primary">
      <Toaster />
      <main className={isExerciseMode ? "flex-1" : "flex-1 pb-24"}>
        <Routes>
          <Route path="/" element={<WorkoutPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/exercise/:sessionId" element={<ExerciseModePage />} />
          <Route path="*" element={<WorkoutPage />} />
        </Routes>
      </main>

      {!isExerciseMode && (
        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-border-subtle bg-surface-raised/95 backdrop-blur"
        >
          <div className="mx-auto flex w-full max-w-md items-stretch justify-around pb-safe">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `touch-target flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                    isActive ? "text-accent" : "text-text-muted hover:text-text-primary"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
