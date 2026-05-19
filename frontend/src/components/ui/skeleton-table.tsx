import { Skeleton } from "./skeleton"

interface SkeletonTableProps {
  rows?: number
  columns?: number
  className?: string
}

export function SkeletonTable({ rows = 5, columns = 4, className }: SkeletonTableProps) {
  return (
    <div className={className}>
      {/* Table Header */}
      <div className="border-b">
        <div className="flex items-center gap-4 p-4">
          {Array.from({ length: columns }).map((_, index) => (
            <Skeleton key={index} className="h-4 w-[100px]" />
          ))}
        </div>
      </div>
      
      {/* Table Rows */}
      <div className="divide-y">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="flex items-center gap-4 p-4">
            {Array.from({ length: columns }).map((_, colIndex) => (
              <Skeleton 
                key={colIndex} 
                className={`h-4 ${colIndex === 0 ? 'w-[150px]' : colIndex === columns - 1 ? 'w-[100px]' : 'w-[120px]'}`} 
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

// Specific skeleton for department table
export function DepartmentSkeletonTable() {
  return (
    <div>
      {/* Search and Actions Header */}
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-10 w-[300px]" />
        <Skeleton className="h-10 w-[140px]" />
      </div>
      
      {/* Table */}
      <div className="border rounded-lg">
        {/* Table Header */}
        <div className="border-b bg-muted/50">
          <div className="flex items-center gap-4 p-4">
            <Skeleton className="h-4 w-[200px]" />
            <Skeleton className="h-4 w-[150px]" />
            <Skeleton className="h-4 w-[100px]" />
            <Skeleton className="h-4 w-[120px]" />
          </div>
        </div>
        
        {/* Table Rows */}
        <div className="divide-y">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 p-4">
              <Skeleton className="h-4 w-[200px]" />
              <Skeleton className="h-4 w-[150px]" />
              <Skeleton className="h-4 w-[100px]" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Specific skeleton for location table
export function LocationSkeletonTable() {
  return (
    <div>
      {/* Search and Actions Header */}
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-10 w-[300px]" />
        <Skeleton className="h-10 w-[140px]" />
      </div>
      
      {/* Table */}
      <div className="border rounded-lg">
        {/* Table Header */}
        <div className="border-b bg-muted/50">
          <div className="flex items-center gap-4 p-4">
            <Skeleton className="h-4 w-[180px]" />
            <Skeleton className="h-4 w-[120px]" />
            <Skeleton className="h-4 w-[100px]" />
            <Skeleton className="h-4 w-[120px]" />
            <Skeleton className="h-4 w-[100px]" />
          </div>
        </div>
        
        {/* Table Rows */}
        <div className="divide-y">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 p-4">
              <Skeleton className="h-4 w-[180px]" />
              <Skeleton className="h-4 w-[120px]" />
              <Skeleton className="h-4 w-[100px]" />
              <Skeleton className="h-4 w-[120px]" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Specific skeleton for company table
export function CompanySkeletonTable() {
  return (
    <div>
      {/* Search and Actions Header */}
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-10 w-[300px]" />
        <Skeleton className="h-10 w-[140px]" />
      </div>
      
      {/* Table */}
      <div className="border rounded-lg">
        {/* Table Header */}
        <div className="border-b bg-muted/50">
          <div className="flex items-center gap-4 p-4">
            <Skeleton className="h-4 w-[200px]" />
            <Skeleton className="h-4 w-[150px]" />
            <Skeleton className="h-4 w-[120px]" />
            <Skeleton className="h-4 w-[100px]" />
            <Skeleton className="h-4 w-[120px]" />
          </div>
        </div>
        
        {/* Table Rows */}
        <div className="divide-y">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 p-4">
              <Skeleton className="h-4 w-[200px]" />
              <Skeleton className="h-4 w-[150px]" />
              <Skeleton className="h-4 w-[120px]" />
              <Skeleton className="h-4 w-[100px]" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Specific skeleton for user table
export function UserSkeletonTable() {
  return (
    <div>
      {/* Search and Actions Header */}
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-10 w-[300px]" />
        <Skeleton className="h-10 w-[140px]" />
      </div>
      
      {/* Table */}
      <div className="border rounded-lg">
        {/* Table Header */}
        <div className="border-b bg-muted/50">
          <div className="flex items-center gap-4 p-4">
            <Skeleton className="h-4 w-[180px]" />
            <Skeleton className="h-4 w-[120px]" />
            <Skeleton className="h-4 w-[100px]" />
            <Skeleton className="h-4 w-[120px]" />
            <Skeleton className="h-4 w-[100px]" />
          </div>
        </div>
        
        {/* Table Rows */}
        <div className="divide-y">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 p-4">
              <Skeleton className="h-4 w-[180px]" />
              <Skeleton className="h-4 w-[120px]" />
              <Skeleton className="h-4 w-[100px]" />
              <Skeleton className="h-4 w-[120px]" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Specific skeleton for shift table
export function ShiftSkeletonTable() {
  return (
    <div>
      {/* Search and Actions Header */}
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-10 w-[300px]" />
        <Skeleton className="h-10 w-[140px]" />
      </div>
      
      {/* Table */}
      <div className="border rounded-lg">
        {/* Table Header */}
        <div className="border-b bg-muted/50">
          <div className="flex items-center gap-4 p-4">
            <Skeleton className="h-4 w-[60px]" />
            <Skeleton className="h-4 w-[150px]" />
            <Skeleton className="h-4 w-[80px]" />
            <Skeleton className="h-4 w-[200px]" />
            <Skeleton className="h-4 w-[80px]" />
            <Skeleton className="h-4 w-[100px]" />
          </div>
        </div>
        
        {/* Table Rows */}
        <div className="divide-y">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 p-4">
              <Skeleton className="h-4 w-[60px]" />
              <Skeleton className="h-4 w-[150px]" />
              <Skeleton className="h-4 w-[80px]" />
              <Skeleton className="h-4 w-[200px]" />
              <Skeleton className="h-4 w-[80px]" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
