import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../../ui/card';
import { SkeletonStats } from '../../ui/skeleton-cards';
import { Badge } from '../../ui/badge';
import { 
  Building,
  MapPin,
  Users,
  Clock,
  User,
  Calendar
} from 'lucide-react';
import { staffLocationService } from '../../../services/staffLocation';
import type { Company } from '../../../types/company';
import type { StaffLocation } from '../../../types/staffLocation';

interface CompanyStatisticsTabProps {
  company: Company;
  isLoading: boolean;
  showSkeleton: boolean;
}

const CompanyStatisticsTab: React.FC<CompanyStatisticsTabProps> = ({
  company,
  isLoading,
  showSkeleton
}) => {
  const [staffLocations, setStaffLocations] = useState<StaffLocation[]>([]);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [locationsError, setLocationsError] = useState<string | null>(null);

  // Fetch staff location assignments
  useEffect(() => {
    const fetchStaffLocations = async () => {
      setIsLoadingLocations(true);
      setLocationsError(null);
      
      try {
        const result = await staffLocationService.getStaffLocationsByCompany(company.id);
        if (result.error) {
          setLocationsError(result.error);
        } else {
          setStaffLocations(result.locations ?? []);
        }
      } catch (error) {
        setLocationsError('Failed to fetch staff location assignments');
      } finally {
        setIsLoadingLocations(false);
      }
    };

    if (company.id) {
      fetchStaffLocations();
    }
  }, [company.id]);

  // Group staff locations by location
  const groupedLocations = staffLocations.reduce((acc, assignment) => {
    const locationKey = `${assignment.locationFK}-${assignment.location_name}`;
    if (!acc[locationKey]) {
      acc[locationKey] = {
        locationFK: assignment.locationFK,
        location_name: assignment.location_name,
        location_address: assignment.location_address,
        staff: []
      };
    }
    acc[locationKey].staff.push({
      staffFK: assignment.staffFK,
      staff_username: assignment.staff_username,
      staff_email: assignment.staff_email,
      assigned_date: assignment.assigned_date
    });
    return acc;
  }, {} as Record<string, {
    locationFK: number;
    location_name: string;
    location_address: string;
    staff: Array<{
      staffFK: number;
      staff_username: string;
      staff_email: string;
      assigned_date: string;
    }>;
  }>);
  if (isLoading || showSkeleton) {
    return (
      <Card>
        <CardContent className="p-3 sm:p-6">
          <SkeletonStats count={4} />
          
          <div className="mt-6 sm:mt-8 pt-4 sm:pt-6 border-t">
            <div className="h-5 sm:h-6 bg-muted animate-pulse rounded w-20 sm:w-24 mb-3 sm:mb-4"></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {[...Array(2)].map((_, index) => (
                <div key={index} className="bg-muted/20 rounded-lg p-3 sm:p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 bg-muted animate-pulse rounded"></div>
                    <div className="h-3 sm:h-4 bg-muted animate-pulse rounded w-24 sm:w-32"></div>
                  </div>
                  <div className="h-3 sm:h-4 bg-muted animate-pulse rounded w-full"></div>
                  <div className="h-3 sm:h-4 bg-muted animate-pulse rounded w-3/4 mt-1 sm:mt-2"></div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-3 sm:p-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-6">
          <div className="text-center">
            <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-2 sm:mb-3">
              <Building className="w-4 h-4 sm:w-6 sm:h-6 text-blue-600" />
            </div>
            <div className="text-lg sm:text-2xl font-bold text-blue-600">
              {company.statistics?.total_departments || 0}
            </div>
            <div className="text-xs sm:text-sm text-muted-foreground">Departments</div>
          </div>
          
          <div className="text-center">
            <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-2 sm:mb-3">
              <MapPin className="w-4 h-4 sm:w-6 sm:h-6 text-green-600" />
            </div>
            <div className="text-lg sm:text-2xl font-bold text-green-600">
              {company.statistics?.total_locations || 0}
            </div>
            <div className="text-xs sm:text-sm text-muted-foreground">Locations</div>
          </div>
          
          <div className="text-center">
            <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-full bg-purple-100 flex items-center justify-center mx-auto mb-2 sm:mb-3">
              <Users className="w-4 h-4 sm:w-6 sm:h-6 text-purple-600" />
            </div>
            <div className="text-lg sm:text-2xl font-bold text-purple-600">
              {company.statistics?.total_staff || 0}
            </div>
            <div className="text-xs sm:text-sm text-muted-foreground">Staff</div>
          </div>
          
          <div className="text-center">
            <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-full bg-orange-100 flex items-center justify-center mx-auto mb-2 sm:mb-3">
              <Clock className="w-4 h-4 sm:w-6 sm:h-6 text-orange-600" />
            </div>
            <div className="text-lg sm:text-2xl font-bold text-orange-600">
              {company.statistics?.total_shifts || 0}
            </div>
            <div className="text-xs sm:text-sm text-muted-foreground">Shifts</div>
          </div>
        </div>
        
        <div className="mt-6 sm:mt-8 pt-4 sm:pt-6 border-t">
          <h4 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">Summary</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="bg-blue-50 dark:bg-blue-950/20 rounded-lg p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-2">
                <Building className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" />
                <span className="text-sm sm:text-base font-medium text-blue-900 dark:text-blue-100">Department Overview</span>
              </div>
              <p className="text-xs sm:text-sm text-blue-700 dark:text-blue-300">
                This company has {company.statistics?.total_departments || 0} departments managing different areas of operations.
              </p>
            </div>
            
            <div className="bg-green-50 dark:bg-green-950/20 rounded-lg p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="w-3 h-3 sm:w-4 sm:h-4 text-green-600" />
                <span className="text-sm sm:text-base font-medium text-green-900 dark:text-green-100">Location Coverage</span>
              </div>
              <p className="text-xs sm:text-sm text-green-700 dark:text-green-300">
                Operating across {company.statistics?.total_locations || 0} locations with {company.statistics?.total_staff || 0} staff members.
              </p>
            </div>
          </div>
        </div>

        {/* Staff Location Assignments Section */}
        <div className="mt-6 sm:mt-8 pt-4 sm:pt-6 border-t">
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <User className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
            <h4 className="text-base sm:text-lg font-semibold">Staff Location Assignments</h4>
            <Badge variant="secondary" className="text-xs">
              {staffLocations.length} assignments
            </Badge>
          </div>
          
          {isLoadingLocations ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, index) => (
                <div key={index} className="bg-muted/20 rounded-lg p-3 sm:p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 bg-muted animate-pulse rounded"></div>
                    <div className="h-4 sm:h-5 bg-muted animate-pulse rounded w-32 sm:w-40"></div>
                  </div>
                  <div className="h-3 sm:h-4 bg-muted animate-pulse rounded w-full"></div>
                  <div className="h-3 sm:h-4 bg-muted animate-pulse rounded w-3/4 mt-1 sm:mt-2"></div>
                </div>
              ))}
            </div>
          ) : locationsError ? (
            <div className="bg-red-50 dark:bg-red-950/20 rounded-lg p-3 sm:p-4">
              <p className="text-sm text-red-700 dark:text-red-300">{locationsError}</p>
            </div>
          ) : Object.keys(groupedLocations).length === 0 ? (
            <div className="bg-muted/20 rounded-lg p-3 sm:p-4 text-center">
              <MapPin className="w-8 h-8 sm:w-10 sm:h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No staff location assignments found</p>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.values(groupedLocations).map((location) => (
                <div key={location.locationFK} className="bg-purple-50 dark:bg-purple-950/20 rounded-lg p-3 sm:p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3 h-3 sm:w-4 sm:h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <h5 className="text-sm sm:text-base font-medium text-purple-900 dark:text-purple-100">
                          {location.location_name}
                        </h5>
                        <p className="text-xs text-purple-700 dark:text-purple-300">
                          {location.location_address}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {location.staff.length} staff
                    </Badge>
                  </div>
                  
                  <div className="mt-2 space-y-1">
                    {location.staff.map((staff) => (
                      <div key={staff.staffFK} className="flex items-center justify-between text-xs sm:text-sm">
                        <div className="flex items-center gap-2">
                          <User className="w-3 h-3 text-purple-600" />
                          <span className="text-purple-800 dark:text-purple-200 font-medium">
                            {staff.staff_username}
                          </span>
                          <span className="text-purple-600 dark:text-purple-400">
                            ({staff.staff_email})
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-purple-600 dark:text-purple-400">
                          <Calendar className="w-3 h-3" />
                          <span>{new Date(staff.assigned_date).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default CompanyStatisticsTab;



