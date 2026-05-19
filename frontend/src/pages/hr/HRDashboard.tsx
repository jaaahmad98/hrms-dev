import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import { dashboardService, type HRCompanyAttendanceTrendsData, type HRCompanyDashboardData, type HRStaffBasicDetail } from '../../services/dashboard';
import { leaveService } from '../../services/leave';
import { locationService } from '../../services/location';
import { Users, Building2, Clock, LogIn, LogOut, TrendingUp, MapPin, Layers, ClipboardList, Hand, CalendarDays } from 'lucide-react';
import RecentActivities from '../../components/dashboard/RecentActivities';
import { DataTable } from '../../components/ui/data-table';
import type { ColumnDef } from '@tanstack/react-table';
import { Button } from '../../components/ui/button';

type PeriodKey = 'one_month' | 'three_months' | 'six_months';

const formatNumber = (n: number | undefined) => (typeof n === 'number' ? n.toLocaleString() : '-');

const formatTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

// Simple responsive inline SVG line chart without external libraries
const TrendsChart: React.FC<{ label: string; data: { x: Date; y: number }[] }> = ({ label, data }) => {
  const width = 800; // viewBox width
  const height = 240; // viewBox height
  const padding = 32;

  const pathD = useMemo(() => {
    if (!data.length) return '';
    const xs = data.map(d => d.x.getTime());
    const ys = data.map(d => d.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const scaleX = (t: number) => {
      if (maxX === minX) return padding;
      return padding + ((t - minX) / (maxX - minX)) * (width - padding * 2);
    };
    const scaleY = (v: number) => {
      if (maxY === minY) return height - padding;
      // invert Y for SVG (0 at top)
      return padding + (1 - (v - minY) / (maxY - minY)) * (height - padding * 2);
    };
    const [first, ...rest] = data;
    let d = `M ${scaleX(first.x.getTime())} ${scaleY(first.y)}`;
    for (const pt of rest) {
      d += ` L ${scaleX(pt.x.getTime())} ${scaleY(pt.y)}`;
    }
    return d;
  }, [data]);

  const xTicks = useMemo(() => {
    if (data.length < 2) return [] as { x: number; label: string }[];
    const first = data[0].x.getTime();
    const last = data[data.length - 1].x.getTime();
    const count = 4;
    const ticks: { x: number; label: string }[] = [];
    for (let i = 0; i <= count; i++) {
      const t = first + ((last - first) * i) / count;
      ticks.push({ x: t, label: new Date(t).toLocaleDateString() });
    }
    return ticks;
  }, [data]);

  const ys = data.map(d => d.y);
  const minY = ys.length ? Math.min(...ys) : 0;
  const maxY = ys.length ? Math.max(...ys) : 0;

  const scaleX = (t: number) => {
    const xs = data.map(d => d.x.getTime());
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxX = xs.length ? Math.max(...xs) : 1;
    if (maxX === minX) return padding;
    return padding + ((t - minX) / (maxX - minX)) * (width - padding * 2);
  };

  const scaleY = (v: number) => {
    if (maxY === minY) return height - padding;
    return padding + (1 - (v - minY) / (maxY - minY)) * (height - padding * 2);
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-60">
      {/* Axes */}
      <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="currentColor" className="text-muted-foreground" strokeWidth={0.5} />
      <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="currentColor" className="text-muted-foreground" strokeWidth={0.5} />

      {/* X ticks */}
      {xTicks.map((tick, i) => (
        <g key={i}>
          <line x1={scaleX(tick.x)} y1={height - padding} x2={scaleX(tick.x)} y2={height - padding + 4} stroke="currentColor" className="text-muted-foreground" strokeWidth={0.5} />
          <text x={scaleX(tick.x)} y={height - padding + 16} textAnchor="middle" className="fill-current text-xs">
            {tick.label}
          </text>
        </g>
      ))}

      {/* Line path */}
      {pathD && (
        <path d={pathD} fill="none" stroke="currentColor" className="text-primary" strokeWidth={2} />
      )}

      {/* Dots */}
      {data.map((pt, i) => (
        <circle key={i} cx={scaleX(pt.x.getTime())} cy={scaleY(pt.y)} r={2} className="fill-current text-primary" />
      ))}

      {/* Label */}
      <text x={padding} y={padding - 8} className="fill-current text-sm font-medium">
        {label}
      </text>
    </svg>
  );
};

export const HRDashboard: React.FC = () => {
  const [dashboard, setDashboard] = useState<HRCompanyDashboardData | null>(null);
  const [trends, setTrends] = useState<HRCompanyAttendanceTrendsData | null>(null);
  const [period, setPeriod] = useState<PeriodKey>('one_month');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [locationsCount, setLocationsCount] = useState<number | null>(null);
  const [pendingLeaveCount, setPendingLeaveCount] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const [dash, tr, counters] = await Promise.all([
          dashboardService.getHRDashboard(),
          dashboardService.getHRCompanyAttendanceTrends(),
          leaveService.getLeaveCounters(),
        ]);
        setDashboard(dash);
        setTrends(tr);
        if (!('error' in counters)) {
          setPendingLeaveCount(counters.counters.pending);
        }

        // Load locations count for current company
        if (dash?.company_info?.id) {
          try {
            const res = await locationService.listLocationsByCompany(dash.company_info.id);
            if ('locations' in res && Array.isArray(res.locations)) {
              setLocationsCount(res.locations.length);
            }
          } catch (e) {
            console.warn('Failed to load locations count');
          }
        }
      } catch (e) {
        console.error(e);
        setError('Failed to load HR dashboard');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  // Greeting and date/time info
  const { greet, dateStr, timeStr } = useMemo(() => {
    const iso = dashboard?.overview?.current_time;
    const d = iso ? new Date(iso) : new Date();
    const hour = d.getHours();
    const g = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const dateS = d.toLocaleDateString();
    const timeS = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return { greet: g, dateStr: dateS, timeStr: timeS };
  }, [dashboard]);
  const hrName = dashboard?.hr_user_info?.username || 'there';

  const trendSeries = useMemo(() => {
    const series: { x: Date; y: number }[] = [];
    const daily = trends?.trends?.[period]?.daily_attendance || [];
    for (const d of daily) {
      series.push({ x: new Date(d.date + 'T00:00:00'), y: d.clocked_in });
    }
    return series;
  }, [trends, period]);

  // Names for staff who clocked in today based on recent activities
  const clockedInToday = useMemo(() => {
    const items = (dashboard as any)?.recent_activities?.activities as any[] | undefined;
    const today = dashboard?.overview?.current_date;
    if (!Array.isArray(items) || !today) return [] as { staff_name: string; location_name: string; time: string }[];
    return items
      .filter((it) => !!it.clock_in_time && (it.clock_in_time as string).startsWith(today))
      .map((it) => ({
        staff_name: it.staff_name as string,
        location_name: it.location_name as string,
        time: it.clock_in_time as string
      }));
  }, [dashboard]);

  // Columns for DataTable
  const clockedInColumns: ColumnDef<HRStaffBasicDetail>[] = useMemo(() => ([
    { accessorKey: 'full_name', header: 'Name' },
    { accessorKey: 'department', header: 'Department' },
    { accessorKey: 'position', header: 'Position' },
    { accessorKey: 'phone_number', header: 'Phone' },
    {
      id: 'clock_in_time',
      header: 'Clock In',
      cell: ({ row }) => formatTime(row.original.clock_in_time || '')
    },
  ]), []);

  const notClockedColumns: ColumnDef<HRStaffBasicDetail>[] = useMemo(() => ([
    { accessorKey: 'full_name', header: 'Name' },
    { accessorKey: 'department', header: 'Department' },
    { accessorKey: 'position', header: 'Position' },
    { accessorKey: 'phone_number', header: 'Phone' },
    { accessorKey: 'status', header: 'Status' },
  ]), []);

  // Map to admin RecentActivities component shape with colored avatar initial
  const mappedRecentActivities = useMemo(() => {
    const items = (dashboard as any)?.recent_activities?.activities as any[] | undefined;
    if (!Array.isArray(items)) return [];
    return items.slice(0, 20).map((item) => ({
      staff_name: item.staff_name,
      location_name: item.location_name,
      clock_in_time: item.clock_in_time,
      clock_out_time: item.clock_out_time,
      status: (item.clock_out_time ? 'clock_out' : 'clock_in') as 'clock_in' | 'clock_out',
      date: ((item.clock_in_time || item.clock_out_time || '').split('T')[0]) || ''
    }));
  }, [dashboard]);

  return (
    <div className="space-y-6">
      <PageHeader 
        title="HR Dashboard" 
        description={dashboard?.company_info?.name ? `${dashboard.company_info.name} overview` : 'Company overview'}
      />

      {/* Top: Attendance Trends */}
      {/* Greeting */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Welcome</CardTitle>
            <Hand className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{greet}, {hrName}</div>
            <p className="text-xs text-muted-foreground">Have a great day</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Today</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dateStr}</div>
            <p className="text-xs text-muted-foreground">{timeStr}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2"><TrendingUp className="h-4 w-4" /> Attendance Trends</CardTitle>
            <div className="flex gap-2">
              {(['one_month', 'three_months', 'six_months'] as PeriodKey[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 rounded text-xs border ${period === p ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
                  aria-pressed={period === p}
                >
                  {p === 'one_month' ? '1M' : p === 'three_months' ? '3M' : '6M'}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {!trends && !isLoading && (
              <div className="text-sm text-muted-foreground">No trends available</div>
            )}
            {!!trends && (
              <TrendsChart
                label="Daily clock-ins"
                data={trendSeries}
              />
            )}
          </CardContent>
        </Card>
        <Card className="transition-colors hover:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <ClipboardList className="h-4 w-4" />
                Pending Leave Requests
              </CardTitle>
            {pendingLeaveCount && pendingLeaveCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.location.assign('/leave-management')}
              >
                View
              </Button>
            )}
            </CardHeader>
            <CardContent>
              {pendingLeaveCount === null ? (
                <p className="text-sm text-muted-foreground">Loading pending requests…</p>
              ) : (
              <div className="space-y-1">
                <div className="text-2xl font-bold">{pendingLeaveCount}</div>
                <p className="text-xs text-muted-foreground">
                  {pendingLeaveCount === 0
                    ? 'No pending leave requests.'
                    : `You have ${pendingLeaveCount} pending leave request${pendingLeaveCount === 1 ? '' : 's'}.`}
                </p>
              </div>
              )}
            </CardContent>
        </Card>
      </div>

      {/* Quick Stats (metric cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Staff</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(dashboard?.overview?.total_staff)}</div>
            <p className="text-xs text-muted-foreground">All employees</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Departments</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(dashboard?.overview?.total_departments)}</div>
            <p className="text-xs text-muted-foreground">Active departments</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Locations</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(locationsCount ?? undefined)}</div>
            <p className="text-xs text-muted-foreground">Active locations</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Links */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Links</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Button asChild variant="outline" className="justify-center gap-2 text-primary hover:bg-primary/10">
              <a href="/employees"><Users className="h-4 w-4" /> Employees</a>
            </Button>
            <Button asChild variant="outline" className="justify-center gap-2 text-primary hover:bg-primary/10">
              <a href="/companies"><Building2 className="h-4 w-4" /> Companies</a>
            </Button>
            <Button asChild variant="outline" className="justify-center gap-2 text-primary hover:bg-primary/10">
              <a href="/departments"><Layers className="h-4 w-4" /> Departments</a>
            </Button>
            <Button asChild variant="outline" className="justify-center gap-2 text-primary hover:bg-primary/10">
              <a href="/locations"><MapPin className="h-4 w-4" /> Locations</a>
            </Button>
            <Button asChild variant="outline" className="justify-center gap-2 text-primary hover:bg-primary/10">
              <a href="/shifts"><Clock className="h-4 w-4" /> Shifts</a>
            </Button>
            <Button asChild variant="outline" className="justify-center gap-2 text-primary hover:bg-primary/10">
              <a href="/attendance-records"><ClipboardList className="h-4 w-4" /> Attendance</a>
            </Button>
          </div>
        </CardContent>
      </Card>

      

      {/* Clocked In Today / Not Clocked In Today */}
      {dashboard?.today_attendance?.staff_details && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Clocked In Today</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={clockedInColumns}
                data={dashboard?.today_attendance?.staff_details?.clocked_in_staff || []}
                searchKey="full_name"
                emptyMessage="No record found"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Not Clocked In Today</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={notClockedColumns}
                data={dashboard?.today_attendance?.staff_details?.absent_staff || []}
                searchKey="full_name"
                emptyMessage="No record found"
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Loading / Error States */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Loading...</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-6 bg-muted rounded w-24 mb-2" />
              <div className="h-3 bg-muted rounded w-32" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Loading...</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-6 bg-muted rounded w-24 mb-2" />
              <div className="h-3 bg-muted rounded w-32" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Loading...</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-6 bg-muted rounded w-24 mb-2" />
              <div className="h-3 bg-muted rounded w-32" />
            </CardContent>
          </Card>
        </div>
      )}

      {error && (
        <div role="alert" className="text-red-600 text-sm">{error}</div>
      )}

      

      {/* Recent Activities */}
      <RecentActivities activities={mappedRecentActivities} isLoading={isLoading} />
    </div>
  );
};

export default HRDashboard;
