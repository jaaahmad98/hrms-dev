"use client"

import * as React from "react"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, UserPlus, Download, FileText, FileSpreadsheet } from "lucide-react"

import { Button } from "./button"
import { Input } from "./input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table"

import type { ExportColumn } from "../../utils/exportUtils"
import { exportToPDF, exportToExcel, getCurrentDate } from "../../utils/exportUtils"

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchKey?: string
  searchPlaceholder?: string
  searchFilter?: (data: TData[], searchValue: string) => TData[]
  onCreateUser?: () => void
  createButtonText?: string
  exportColumns?: ExportColumn[]
  exportTitle?: string
  exportFilename?: string
  // Message to show when there are no rows after filtering
  emptyMessage?: string
  // Server-side pagination props
  serverSidePagination?: boolean
  currentPage?: number
  pageSize?: number
  totalPages?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (size: number) => void
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = "Search...",
  searchFilter,
  onCreateUser,
  createButtonText = "Create User",
  exportColumns,
  exportTitle,
  exportFilename,
  emptyMessage,
  // Server-side pagination props
  serverSidePagination = false,
  currentPage = 1,
  pageSize = 10,
  totalPages = 0,
  onPageChange,
  onPageSizeChange,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  )
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [searchValue, setSearchValue] = React.useState("")

  // Export functions
  const handleExportPDF = () => {
    if (!exportColumns || !exportTitle || !exportFilename) return;
    const filename = `${exportFilename}_${getCurrentDate()}`;
    exportToPDF(data, exportColumns, exportTitle, filename);
  };

  const handleExportExcel = () => {
    if (!exportColumns || !exportTitle || !exportFilename) return;
    const filename = `${exportFilename}_${getCurrentDate()}`;
    exportToExcel(data, exportColumns, exportTitle, filename);
  };

  // Apply custom search filter if provided
  const filteredData = React.useMemo(() => {
    if (searchFilter && searchValue) {
      return searchFilter(data, searchValue);
    }
    return data;
  }, [data, searchFilter, searchValue]);

  const table = useReactTable({
    data: filteredData,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: serverSidePagination ? undefined : getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    // Server-side pagination configuration
    manualPagination: serverSidePagination,
    /* [ORIGINAL - DO NOT DELETE YET]
    pageCount: serverSidePagination ? totalPages : -1,
    */
    // [MODIFIED] -> Only set pageCount when using server-side pagination
    ...(serverSidePagination ? { pageCount: totalPages } : {}),
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      ...(serverSidePagination && {
        pagination: {
          pageIndex: currentPage - 1, // TanStack Table uses 0-based indexing
          pageSize: pageSize,
        },
      }),
    },
  })

  // Reset to first page if current page is beyond available pages
  React.useEffect(() => {
    if (!serverSidePagination && table.getPageCount() > 0 && table.getState().pagination.pageIndex >= table.getPageCount()) {
      table.setPageIndex(0);
    }
  }, [table, serverSidePagination, filteredData.length]);

  const rowModel = serverSidePagination ? table.getRowModel() : table.getPaginationRowModel()

  return (
    <div className="w-full">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between py-1 sm:py-2 gap-2 sm:gap-3">
        <div className="flex items-center gap-3 sm:gap-4 w-full lg:w-auto">
          {searchKey && (
            <Input
              placeholder={searchPlaceholder}
              value={searchFilter ? searchValue : (table.getColumn(searchKey)?.getFilterValue() as string) ?? ""}
              onChange={React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
                const value = event.target.value;
                if (searchFilter) {
                  setSearchValue(value);
                } else {
                  table.getColumn(searchKey)?.setFilterValue(value);
                }
              }, [table, searchKey, searchFilter])}
              className="w-full lg:w-80"
            />
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 w-full lg:w-auto">
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 w-full sm:w-auto relative">
              <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap min-w-[40px]">Show:</span>
              <Select
                value={`${serverSidePagination ? pageSize : table.getState().pagination.pageSize}`}
                onValueChange={(value) => {
                  if (serverSidePagination && onPageSizeChange) {
                    onPageSizeChange(Number(value))
                  } else {
                    table.setPageSize(Number(value))
                  }
                }}
              >
                <SelectTrigger className="h-8 w-full sm:w-[70px]">
                  <SelectValue placeholder={table.getState().pagination.pageSize} />
                </SelectTrigger>
                <SelectContent side="bottom" align="start">
                  {[10, 20, 25, 30, 40, 50].map((pageSize) => (
                    <SelectItem key={pageSize} value={`${pageSize}`}>
                      {pageSize}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Export buttons */}
          {exportColumns && exportTitle && exportFilename && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2 w-full sm:w-auto justify-center">
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export Data</span>
                  <span className="sm:hidden">Export</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="bottom">
                <DropdownMenuItem onClick={handleExportPDF}>
                  <FileText className="w-4 h-4 mr-2" />
                  Download as PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportExcel}>
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  Download as Excel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          
          {onCreateUser && (
            <Button
              onClick={onCreateUser}
              className="flex items-center gap-2 w-full sm:w-auto justify-center"
            >
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">{createButtonText}</span>
              <span className="sm:hidden">Add New</span>
            </Button>
          )}
        </div>
      </div>
      <div className="rounded-md border overflow-x-auto">
        <Table className="min-w-[500px] lg:min-w-[600px]">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            { /* [ORIGINAL - DO NOT DELETE YET]
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  {emptyMessage ?? "No results."}
                </TableCell>
              </TableRow>
            )}
            */ }
            { /* [MODIFIED] -> Use explicit pagination row model for client-side */ }
            {rowModel.rows?.length ? (
              rowModel.rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  {emptyMessage ?? "No results."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-between px-2 py-2 sm:py-4 gap-3 sm:gap-4">
        <div className="text-muted-foreground flex-1 text-xs sm:text-sm text-center sm:text-left">
          {table.getFilteredSelectedRowModel().rows.length} of{" "}
          {table.getFilteredRowModel().rows.length} row(s) selected.
        </div>
        <div className="flex flex-col sm:flex-row items-center space-y-2 sm:space-y-0 sm:space-x-4 lg:space-x-6">
          <div className="flex items-center justify-center text-sm font-medium">
            <span className="text-xs sm:text-sm text-muted-foreground mr-2">Page:</span>
            <span>
              {serverSidePagination ? currentPage : table.getState().pagination.pageIndex + 1} of {serverSidePagination ? totalPages : (table.getPageCount() === -1 ? 1 : table.getPageCount())}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (serverSidePagination && onPageChange) {
                  onPageChange(1)
                } else {
                  table.setPageIndex(0)
                }
              }}
              disabled={serverSidePagination ? currentPage <= 1 : (!table.getCanPreviousPage() || table.getPageCount() <= 1)}
              className="hidden h-8 w-8 p-0 lg:flex"
            >
              <span className="sr-only">Go to first page</span>
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (serverSidePagination && onPageChange) {
                  onPageChange(currentPage - 1)
                } else {
                  table.previousPage()
                }
              }}
              disabled={serverSidePagination ? currentPage <= 1 : (!table.getCanPreviousPage() || table.getPageCount() <= 1)}
              className="h-8 w-8 p-0"
            >
              <span className="sr-only">Go to previous page</span>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (serverSidePagination && onPageChange) {
                  onPageChange(currentPage + 1)
                } else {
                  table.nextPage()
                }
              }}
              disabled={serverSidePagination ? currentPage >= totalPages : (!table.getCanNextPage() || table.getPageCount() <= 1)}
              className="h-8 w-8 p-0"
            >
              <span className="sr-only">Go to next page</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (serverSidePagination && onPageChange) {
                  onPageChange(totalPages)
                } else {
                  table.setPageIndex(table.getPageCount() - 1)
                }
              }}
              disabled={serverSidePagination ? currentPage >= totalPages : (!table.getCanNextPage() || table.getPageCount() <= 1)}
              className="hidden h-8 w-8 p-0 lg:flex"
            >
              <span className="sr-only">Go to last page</span>
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
