"use client";

import * as React from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const themeOptions = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

type ThemeValue = (typeof themeOptions)[number]["value"];

function getActiveThemeFromDocument(): ThemeValue {
  if (typeof document === "undefined") return "system";
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "light" || explicit === "dark" || explicit === "system") {
    return explicit;
  }
  return document.documentElement.classList.contains("dark")
    ? "dark"
    : "light";
}

function subscribeDocumentTheme(callback: () => void) {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"],
  });
  return () => observer.disconnect();
}

function useDocumentActiveTheme(): ThemeValue {
  return React.useSyncExternalStore(
    subscribeDocumentTheme,
    getActiveThemeFromDocument,
    () => "system",
  );
}

export function ModeToggle() {
  const { setTheme } = useTheme();
  const activeTheme = useDocumentActiveTheme();
  const activeOption =
    themeOptions.find((option) => option.value === activeTheme) ??
    themeOptions[2];

  const ActiveIcon = activeOption.Icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-10 gap-2 px-3"
          aria-label={`Theme: ${activeOption.label}. Change theme.`}
        >
          <ActiveIcon aria-hidden="true" className="size-4" />
          <span aria-hidden="true">{activeOption.label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {themeOptions.map((option) => {
          const isActive = option.value === activeTheme;
          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => setTheme(option.value)}
              aria-label={isActive ? `${option.label} (current)` : option.label}
            >
              <span className="flex w-full items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2">
                  <option.Icon aria-hidden="true" className="size-4" />
                  {option.label}
                </span>
                {isActive && (
                  <Check
                    aria-hidden="true"
                    className="size-4 text-foreground"
                  />
                )}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
