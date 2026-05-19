import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { 
  User, 
  MapPin, 
  Clock, 
  Building, 
  Calendar,
  UserCheck,
  MapPin as LocationIcon,
  Clock as TimeIcon,
  Smartphone
} from 'lucide-react';
import type { DetailedUser } from '../../types/user';

interface UserDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: DetailedUser | null;
}

const UserDetailsModal: React.FC<UserDetailsModalProps> = ({
  isOpen,
  onClose,
  user
}) => {
  const [activeTab, setActiveTab] = useState('overview');

  // Debug: Log the user data to see what we're receiving
  React.useEffect(() => {
    if (user) {
      console.log('UserDetailsModal - User data:', user);
      console.log('UserDetailsModal - Staff data:', user.staff);
      console.log('UserDetailsModal - Department data:', user.department);
      console.log('UserDetailsModal - Location assignments:', user.location_assignments);
      console.log('UserDetailsModal - Shift assignments:', user.shift_assignments);
    }
  }, [user]);

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            User Details
          </DialogTitle>
        </DialogHeader>

        {!user ? (
          <div className="text-center py-8 text-muted-foreground">
            <User className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>User not found</p>
          </div>
        ) : !user.staff ? (
          <div className="text-center py-8 text-muted-foreground">
            <User className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Invalid user data structure</p>
            <p className="text-xs mt-2">Check console for details</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* User Header */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
                    <User className="w-8 h-8 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-xl font-semibold">{user.staff.username}</h2>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant={user.staff.role_name === 'Admin' ? 'destructive' : user.staff.role_name === 'HR' ? 'default' : 'secondary'}>
                        {user.staff.role_name}
                      </Badge>
                      {user.department && (
                        <Badge variant="outline">
                          <Building className="w-3 h-3 mr-1" />
                          {user.department.name}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="locations">Locations</TabsTrigger>
                <TabsTrigger value="shifts">Shifts</TabsTrigger>
              </TabsList>

              {/* Overview Tab */}
              <TabsContent value="overview" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4" />
                      Basic Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">Username:</span>
                        <span>{user.staff.username}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Role ID:</span>
                        <span>{user.staff.role_id}</span>
                      </div>
                    </div>
                    
                    {/* Device Information */}
                    <div className="pt-4 border-t">
                      <h4 className="font-medium mb-3 flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-orange-600" />
                        Device Information
                      </h4>
                      <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <div className="text-sm text-gray-600 dark:text-gray-400 break-all">
                          {user.staff.device_info || 'No device info available'}
                        </div>
                      </div>
                    </div>
                    
                    {user.department && (
                      <div className="pt-4 border-t">
                        <h4 className="font-medium mb-2">Department Information</h4>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">Location:</span>
                          <span>{user.department.location}</span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

              </TabsContent>

              {/* Locations Tab */}
              <TabsContent value="locations" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <LocationIcon className="w-4 h-4" />
                      Assigned Locations ({user.location_assignments?.length || 0})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!user.location_assignments || user.location_assignments.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <MapPin className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No locations assigned to this user</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {user.location_assignments.map((location) => (
                          <div key={location.id} className="border rounded-lg p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                                  <MapPin className="w-5 h-5 text-green-600" />
                                </div>
                                <div>
                                  <h4 className="font-medium">{location.location_name}</h4>
                                  <p className="text-sm text-muted-foreground capitalize">{location.location_type}</p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <Calendar className="w-3 h-3 text-muted-foreground" />
                                    <span className="text-xs text-muted-foreground">
                                      Assigned: {new Date(location.assigned_date).toLocaleDateString()}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <Badge variant="outline">
                                ID: {location.id}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Shifts Tab */}
              <TabsContent value="shifts" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TimeIcon className="w-4 h-4" />
                      Assigned Shifts ({user.shift_assignments?.length || 0})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!user.shift_assignments || user.shift_assignments.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Clock className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No shifts assigned to this user</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {user.shift_assignments.map((shift) => (
                          <div key={shift.id} className="border rounded-lg p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                                  <Clock className="w-5 h-5 text-orange-600" />
                                </div>
                                <div>
                                  <h4 className="font-medium">{shift.shift_name}</h4>
                                  <p className="text-sm text-muted-foreground capitalize">
                                    {shift.shift_type} shift
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    {shift.start_hour} - {shift.end_hour}
                                  </p>
                                  <div className="flex items-center gap-4 mt-1">
                                    <div className="flex items-center gap-1">
                                      <Calendar className="w-3 h-3 text-muted-foreground" />
                                      <span className="text-xs text-muted-foreground">
                                        Start: {new Date(shift.start_date).toLocaleDateString()}
                                      </span>
                                    </div>
                                    {shift.end_date && (
                                      <div className="flex items-center gap-1">
                                        <Calendar className="w-3 h-3 text-muted-foreground" />
                                        <span className="text-xs text-muted-foreground">
                                          End: {new Date(shift.end_date).toLocaleDateString()}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <MapPin className="w-3 h-3 text-muted-foreground" />
                                    <span className="text-xs text-muted-foreground">
                                      Location: {shift.location_name}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-col gap-1">
                                <Badge variant={shift.is_active ? 'default' : 'secondary'}>
                                  {shift.is_active ? 'Active' : 'Inactive'}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  ID: {shift.id}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default UserDetailsModal;



