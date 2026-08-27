"use client";

import * as React from "react";
import { LiveRegion } from "@/components/ui/live-region";
import {
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ChevronDown, Search, X } from "lucide-react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey?: string;
  searchPlaceholder?: string;
  caption?: string;
  emptyState?: {
    title: string;
    description: string;
    actionLabel?: string;
  };
  columnLabels?: Record<string, string>;
  onRowClick?: (row: TData) => void;
};

export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = "Search…",
  caption,
  emptyState,
  columnLabels,
  onRowClick,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const searchId = React.useId();
  const liveRegionRef = React.useRef<HTMLDivElement | null>(null);

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, columnVisibility },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const filterValue =
    (searchKey
      ? (table.getColumn(searchKey)?.getFilterValue() as string)
      : "") ?? "";

  const filteredCount = table.getFilteredRowModel().rows.length;
  const totalCount = data.length;
  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const pageCount = table.getPageCount();

  // Announce the filter result count through a polite live region so screen
  // readers hear the table change without re-reading every row.
  React.useEffect(() => {
    if (!liveRegionRef.current) return;
    const text = filterValue
      ? `${filteredCount} of ${totalCount} rows match "${filterValue}".`
      : `${filteredCount} rows.`;
    liveRegionRef.current.textContent = text;
  }, [filteredCount, totalCount, filterValue]);

  function clearFilter() {
    if (!searchKey) return;
    table.getColumn(searchKey)?.setFilterValue("");
    // Return focus to the search input so the keyboard path is preserved.
    document.getElementById(searchId)?.focus();
  }

  function labelFor(columnId: string) {
    return columnLabels?.[columnId] ?? columnId;
  }

  const hasRows = table.getRowModel().rows.length > 0;
  const isFiltered = filterValue.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {searchKey && (
          <div className="relative w-full sm:max-w-sm sm:flex-1">
            <label htmlFor={searchId} className="sr-only">
              {searchPlaceholder}
            </label>
            <Search
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2"
            />
            <Input
              id={searchId}
              type="search"
              placeholder={searchPlaceholder}
              value={filterValue}
              onChange={(event) =>
                table.getColumn(searchKey)?.setFilterValue(event.target.value)
              }
              className="h-9 w-full pl-8 pr-9"
            />
            {filterValue && (
              <button
                type="button"
                onClick={clearFilter}
                aria-label="Clear search"
                className="text-muted-foreground hover:text-foreground focus-visible:text-foreground absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-sm"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </div>
        )}
        <div className="flex items-center gap-2 sm:ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                Columns
                <ChevronDown aria-hidden="true" className="ml-1 size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(!!value)}
                  >
                    {labelFor(column.id)}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          {caption && <TableCaption>{caption}</TableCaption>}
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const ariaSort: "ascending" | "descending" | "none" | undefined =
                    canSort
                      ? sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : "none"
                      : undefined;
                  if (!canSort) {
                    return (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    );
                  }
                  return (
                    <TableHead key={header.id} aria-sort={ariaSort}>
                      <button
                        type="button"
                        className="inline-flex min-h-8 items-center gap-1 rounded-sm px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground focus-visible:text-foreground"
                        onClick={header.column.getToggleSortingHandler()}
                        aria-label={`Sort by ${flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}`}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                        {sorted === "asc" && (
                          <ChevronDown
                            aria-hidden="true"
                            className="size-3 -rotate-90 transition-transform duration-200"
                          />
                        )}
                        {sorted === "desc" && (
                          <ChevronDown
                            aria-hidden="true"
                            className="size-3 rotate-90 transition-transform duration-200"
                          />
                        )}
                      </button>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {hasRows ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={onRowClick ? "cursor-pointer" : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center align-middle"
                >
                  {isFiltered ? (
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-2">
                      <p className="text-sm font-medium text-foreground">
                        No matches for &ldquo;{filterValue}&rdquo;
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Try a different search or clear the filter to see all{" "}
                        {totalCount} rows.
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-1"
                        onClick={clearFilter}
                      >
                        Clear search
                      </Button>
                    </div>
                  ) : emptyState ? (
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-2">
                      <p className="text-sm font-medium text-foreground">
                        {emptyState.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {emptyState.description}
                      </p>
                    </div>
                  ) : (
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-1 py-2">
                      <p className="text-sm font-medium text-foreground">
                        No data yet
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Records will appear here as soon as they arrive.
                      </p>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div
        className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
        role="group"
        aria-label="Pagination"
      >
        <div aria-hidden="true">
          Showing{" "}
          <span className="font-medium text-foreground">
            {filteredCount === 0 ? 0 : pageIndex * pageSize + 1}
            {"–"}
            {Math.min((pageIndex + 1) * pageSize, filteredCount)}
          </span>{" "}
          of <span className="font-medium text-foreground">{filteredCount}</span>{" "}
          {filteredCount === 1 ? "row" : "rows"}
          {filteredCount !== totalCount && (
            <> (filtered from {totalCount})</>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="sr-only" aria-live="polite">
            {liveRegionRef.current?.textContent}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="min-h-9"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <span
            aria-label={`Page ${pageIndex + 1} of ${Math.max(pageCount, 1)}`}
            className="text-xs tabular-nums"
          >
            {pageIndex + 1} / {Math.max(pageCount, 1)}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="min-h-9"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </Button>
        </div>
      </div>
      <LiveRegion ref={liveRegionRef} />
    </div>
  );
}
