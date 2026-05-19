import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Users, Edit, Trash2, Plus } from 'lucide-react';
import type { ExtendedProfile, Child } from '../../types/profileExtended';

interface ChildrenInfoTabProps {
  profile: ExtendedProfile;
  onAdd?: () => void;
  onEdit?: (child: Child) => void;
  onDelete?: (child: Child) => void;
  isLoading?: boolean;
}

const ChildrenInfoTab: React.FC<ChildrenInfoTabProps> = ({
  profile,
  onAdd,
  onEdit,
  onDelete,
  isLoading = false
}) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="h-6 w-48 bg-muted animate-pulse rounded"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(2)].map((_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-3 w-24 bg-muted animate-pulse rounded"></div>
                <div className="h-4 w-32 bg-muted animate-pulse rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span className="flex items-center gap-2">
            <Users className="w-5 h-5 text-green-600 dark:text-green-400" />
            Children Information
          </span>
          {onAdd && (
            <Button size="sm" onClick={onAdd} className="w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Add Child
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {profile.children_info.length === 0 ? (
          <div className="text-center py-8">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No children information available</p>
          </div>
        ) : (
          <div className="space-y-4">
            {profile.children_info.map((child) => (
              <div key={child.id} className="border rounded-lg p-4">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                  <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">
                    {child.child_name}
                  </h4>
                  <div className="flex gap-2">
                    {onEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onEdit(child)}
                        className="flex-1 sm:flex-none"
                      >
                        <Edit className="w-3 h-3 mr-1" />
                        <span className="hidden sm:inline">Edit</span>
                      </Button>
                    )}
                    {onDelete && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onDelete(child)}
                        className="text-red-600 hover:text-red-700 flex-1 sm:flex-none"
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        <span className="hidden sm:inline">Delete</span>
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Birth Date</label>
                    <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{child.child_birth_date}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ChildrenInfoTab;
