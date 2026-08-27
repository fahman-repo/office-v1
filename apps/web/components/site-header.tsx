"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { ModeToggle } from "@/components/mode-toggle";
import { NavUser } from "@/components/nav-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function getBreadcrumbs(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return [{ title: "Dashboard", url: "/" }];
  return segments.map((seg, i) => ({
    title: seg.charAt(0).toUpperCase() + seg.slice(1),
    url: "/" + segments.slice(0, i + 1).join("/"),
  }));
}

type SiteHeaderProps = {
  user: {
    name: string;
    email: string;
    avatar: string;
  };
};

export function SiteHeader({ user }: SiteHeaderProps) {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  return (
    <header
      aria-label="Page header"
      className="bg-background safe-top sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-3 sm:px-4"
    >
      <SidebarTrigger className="-ml-1" />
      <Separator
        orientation="vertical"
        className="mr-1 hidden h-4 sm:mr-2 sm:block"
      />
      <nav
        aria-label="Breadcrumb"
        className="min-w-0 flex-1 text-sm font-medium text-muted-foreground"
      >
        <ol className="flex items-center gap-1.5 overflow-hidden">
          {breadcrumbs.map((crumb, i) => {
            const isLast = i === breadcrumbs.length - 1;
            return (
              <li
                key={crumb.url}
                className="flex min-w-0 items-center gap-1.5"
              >
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-muted-foreground/60"
                  >
                    /
                  </span>
                )}
                {isLast ? (
                  <span
                    aria-current="page"
                    className="truncate text-foreground"
                  >
                    {crumb.title}
                  </span>
                ) : (
                  <Link
                    href={crumb.url}
                    className="hidden truncate hover:text-foreground focus-visible:text-foreground sm:inline-block"
                  >
                    {crumb.title}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="relative hidden shrink-0 md:block">
        <label htmlFor="header-search" className="sr-only">
          Search
        </label>
        <Search
          aria-hidden="true"
          className="text-muted-foreground absolute left-2.5 top-1/2 size-4 -translate-y-1/2"
        />
        <Input
          id="header-search"
          type="search"
          placeholder="Search…"
          className="h-9 w-48 pl-8 lg:w-64"
        />
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 md:hidden"
        aria-label={searchOpen ? "Close search" : "Open search"}
        aria-expanded={searchOpen}
        aria-controls="header-search"
        onClick={() => setSearchOpen((open) => !open)}
      >
        <Search aria-hidden="true" className="size-4" />
      </Button>
      {searchOpen && (
        <div className="safe-top absolute inset-x-0 top-14 z-40 flex items-center gap-2 border-b bg-background px-3 py-2 md:hidden">
          <label htmlFor="header-search" className="sr-only">
            Search
          </label>
          <Search
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0"
          />
          <Input
            ref={searchInputRef}
            id="header-search"
            type="search"
            placeholder="Search…"
            className="h-11 min-w-0 flex-1"
            onKeyDown={(event) => {
              if (event.key === "Escape") setSearchOpen(false);
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => setSearchOpen(false)}
          >
            Cancel
          </Button>
        </div>
      )}
      <div className="shrink-0">
        <ModeToggle />
      </div>
      <div className="shrink-0">
        <NavUser user={user} />
      </div>
    </header>
  );
}
