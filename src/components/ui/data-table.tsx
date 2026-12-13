"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Download, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { downloadCsv, toCsv, type CsvValue } from "@/lib/csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingRegion, SkeletonTable } from "@/components/ui/skeletons";

export type DataTableColumn<T> = ColumnDef<T, unknown> & {
  /** Plain header text, used for the column menu and CSV header. */
  meta?: { label?: string; csv?: (row: T) => CsvValue; align?: "left" | "right" };
};

type DataTableProps<T> = {
  columns: DataTableColumn<T>[];
  data: T[];
  /** Used in the CSV filename and the table's accessible name. */
  title: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: { title: string; description?: string; action?: React.ReactNode };
  searchPlaceholder?: string;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  toolbar?: React.ReactNode;
  getRowId?: (row: T) => string;
};

function columnLabel<T>(col: DataTableColumn<T>, fallback: string) {
  return col.meta?.label ?? (typeof col.header === "string" ? col.header : fallback);
}

/**
 * Client-side data table: sort, global filter, paginate, column toggle and CSV export.
 * Server-paginated tables in later phases reuse the same chrome with manual* options.
 */
function DataTable<T>({
  columns,
  data,
  title,
  loading,
  error,
  onRetry,
  empty,
  searchPlaceholder = "Search…",
  pageSize = 10,
  onRowClick,
  toolbar,
  getRowId,
}: DataTableProps<T>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState("");
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter, columnVisibility },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
    getRowId,
    // First click sorts ascending for every column (TanStack defaults numbers to descending).
    sortDescFirst: false,
  });

  const exportCsv = () => {
    const visible = table.getVisibleLeafColumns().filter((c) => c.id !== "actions" && c.id !== "select");
    const headers = visible.map((c) => columnLabel(c.columnDef as DataTableColumn<T>, c.id));
    const rows = table.getFilteredRowModel().rows.map((r) =>
      visible.map((c) => {
        const def = c.columnDef as DataTableColumn<T>;
        return def.meta?.csv ? def.meta.csv(r.original) : (r.getValue(c.id) as CsvValue);
      }),
    );
    const date = new Date().toISOString().slice(0, 10);
    downloadCsv(`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${date}`, toCsv(headers, rows));
  };

  const filtered = table.getFilteredRowModel().rows.length;
  const { pageIndex, pageSize: size } = table.getState().pagination;

  return (
    <div className="flex flex-col gap-3" data-slot="data-table">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={`Search ${title}`}
            className="pl-9"
          />
        </div>
        {toolbar}
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Columns3 aria-hidden /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Show columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {table
                .getAllLeafColumns()
                .filter((c) => c.getCanHide())
                .map((c) => (
                  <DropdownMenuCheckboxItem
                    key={c.id}
                    checked={c.getIsVisible()}
                    onCheckedChange={(v) => c.toggleVisibility(!!v)}
                    onSelect={(e) => e.preventDefault()}
                  >
                    {columnLabel(c.columnDef as DataTableColumn<T>, c.id)}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={loading || filtered === 0}>
            <Download aria-hidden /> CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <LoadingRegion label={`Loading ${title}`}>
          <SkeletonTable cols={Math.min(columns.length, 6)} />
        </LoadingRegion>
      ) : error ? (
        <EmptyState
          variant="500"
          size={160}
          title="We couldn't load this list"
          description={error}
          action={
            onRetry ? (
              <Button variant="outline" onClick={onRetry}>
                Try again
              </Button>
            ) : undefined
          }
          compact
        />
      ) : data.length === 0 ? (
        <EmptyState
          variant={globalFilter ? "filters-no-match" : "no-shipments"}
          size={160}
          title={globalFilter ? undefined : (empty?.title ?? "Nothing here yet")}
          description={globalFilter ? undefined : empty?.description}
          action={globalFilter ? undefined : empty?.action}
          onAction={globalFilter ? () => setGlobalFilter("") : undefined}
          compact
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <Table aria-label={title}>
            <TableHeader className="bg-muted/50">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    const def = header.column.columnDef as DataTableColumn<T>;
                    return (
                      <TableHead
                        key={header.id}
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                        className={cn(
                          "h-11 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase",
                          def.meta?.align === "right" && "text-right",
                        )}
                      >
                        {header.isPlaceholder ? null : header.column.getCanSort() ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 uppercase hover:bg-accent hover:text-foreground"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === "asc" ? (
                              <ArrowUp className="size-3.5" aria-hidden />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="size-3.5" aria-hidden />
                            ) : (
                              <ArrowUpDown className="size-3.5 opacity-50" aria-hidden />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={cn(onRowClick && "cursor-pointer")}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const def = cell.column.columnDef as DataTableColumn<T>;
                      return (
                        <TableCell
                          key={cell.id}
                          className={cn("px-4 py-3", def.meta?.align === "right" && "text-right tabular-nums")}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={table.getVisibleLeafColumns().length}
                    className="h-28 text-center text-muted-foreground"
                  >
                    No results for “{globalFilter}”.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {!loading && !error && data.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p aria-live="polite">
            {filtered === 0
              ? "0 results"
              : `${pageIndex * size + 1}–${Math.min((pageIndex + 1) * size, filtered)} of ${filtered}`}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label="Previous page"
            >
              <ChevronLeft />
            </Button>
            <span className="tabular-nums">
              Page {pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              aria-label="Next page"
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { DataTable };
