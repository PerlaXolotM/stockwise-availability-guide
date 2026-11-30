import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const ThemeContext = createContext({ dark: false, toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = window.localStorage.getItem("stockwise-theme");
    setDark(saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  const toggle = () => {
    setDark((current) => {
      window.localStorage.setItem("stockwise-theme", current ? "light" : "dark");
      return !current;
    });
  };
  return <ThemeContext.Provider value={{ dark, toggle }}>{children}</ThemeContext.Provider>;
}

export function ThemeToggle() {
  const { dark, toggle } = useContext(ThemeContext);
  const label = dark ? "Activar modo claro" : "Activar modo oscuro";
  return <Button variant="outline" size="icon" className="fixed bottom-4 right-4 z-50 shadow-soft" onClick={toggle} aria-label={label} title={label} aria-pressed={dark}>{dark ? <Sun /> : <Moon />}</Button>;
}