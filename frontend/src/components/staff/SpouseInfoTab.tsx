import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Heart, Edit, Trash2, Plus } from 'lucide-react';
import type { ExtendedProfile, Spouse } from '../../types/profileExtended';

interface SpouseInfoTabProps {
  profile: ExtendedProfile;
  onAdd?: () => void;
  onEdit?: (spouse: Spouse) => void;
  onDelete?: (spouse: Spouse) => void;
  isLoading?: boolean;
}

const SpouseInfoTab: React.FC<SpouseInfoTabProps> = ({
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
            <Heart className="w-5 h-5 text-pink-600 dark:text-pink-400" />
            Spouse Information
          </span>
          {onAdd && (
            <Button size="sm" onClick={onAdd} className="w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Add Spouse
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {profile.spouse_info.length === 0 ? (
          <div className="text-center py-8">
            <Heart className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No spouse information available</p>
          </div>
        ) : (
          <div className="space-y-4">
            {profile.spouse_info.map((spouse) => (
              <div key={spouse.id} className="border rounded-lg p-4">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-4">
                  <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm sm:text-base">
                    {spouse.spouse_name}
                  </h4>
                  <div className="flex gap-2">
                    {onEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onEdit(spouse)}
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
                        onClick={() => onDelete(spouse)}
                        className="text-red-600 hover:text-red-700 flex-1 sm:flex-none"
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        <span className="hidden sm:inline">Delete</span>
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">IC Number</label>
                    <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">{spouse.spouse_ic_number}</p>
                  </div>
                  <div>
                    <label className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Income</label>
                    <p className="text-sm sm:text-base text-gray-900 dark:text-gray-100">
                      RM {parseFloat(String(spouse.spouse_income || '0')).toFixed(2)}
                    </p>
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

export default SpouseInfoTab;
