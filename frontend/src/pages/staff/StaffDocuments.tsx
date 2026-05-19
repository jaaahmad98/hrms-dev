import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { PageHeader } from '../../components/ui/page-header';
import { Skeleton } from '../../components/ui/skeleton';
import {
  FileText,
  Download,
  Calendar,
  ClipboardList,
  ShieldCheck,
  FileCheck,
  Inbox,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiService, API_BASE_URL } from '../../services/api';
import { toast } from 'sonner';

interface LeaveDocument {
  request_id: number;
  leave_type: string;
  start_date: string;
  end_date: string;
  status: string;
  attachment?: string | null;
  scanned_form?: string | null;
  signed_form_key?: string | null;
}

interface DocumentCategory {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  bgColor: string;
}

const documentCategories: DocumentCategory[] = [
  {
    title: 'Leave Forms',
    description: 'Signed and scanned leave forms uploaded for your approved leave requests.',
    icon: Calendar,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-100 dark:bg-emerald-900/20',
  },
  {
    title: 'Employment Documents',
    description: 'Offer letters, contracts, and employment confirmation documents.',
    icon: ClipboardList,
    iconColor: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/20',
  },
  {
    title: 'Policy & Compliance',
    description: 'Company policies, code of conduct, and compliance acknowledgements.',
    icon: ShieldCheck,
    iconColor: 'text-purple-600 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/20',
  },
  {
    title: 'Certificates',
    description: 'Training certificates and other professional credentials.',
    icon: FileCheck,
    iconColor: 'text-orange-600 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/20',
  },
];

const StaffDocuments: React.FC = () => {
  const { user } = useAuth();
  const [leaveDocs, setLeaveDocs] = useState<LeaveDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user?.staff_id) {
      loadLeaveDocuments();
    }
  }, [user?.staff_id]);

  const loadLeaveDocuments = async () => {
    if (!user?.staff_id) return;
    setIsLoading(true);
    try {
      const response = await apiService.get<any>(`/staff-leave-history/${user.staff_id}/`);
      if (response.error) {
        console.warn('Failed to load leave documents:', response.error);
        setLeaveDocs([]);
      } else {
        const items: any[] =
          response.data?.requests || response.data?.leave_requests || response.data || [];
        const docs = items
          .filter((item: any) => item.attachment || item.scanned_form || item.signed_form_key)
          .map((item: any) => ({
            request_id: item.request_id || item.id,
            leave_type: item.leave_type_name || item.leave_type || 'Leave',
            start_date: item.start_date,
            end_date: item.end_date,
            status: item.status || 'Pending',
            attachment: item.attachment,
            scanned_form: item.scanned_form,
            signed_form_key: item.signed_form_key,
          }));
        setLeaveDocs(docs);
      }
    } catch (error) {
      console.error('Load leave documents error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (relativePath: string | null | undefined, label: string) => {
    if (!relativePath) {
      toast.error('No file available to download');
      return;
    }
    const fullUrl = relativePath.startsWith('http')
      ? relativePath
      : `${API_BASE_URL.replace('/api', '')}${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
    try {
      window.open(fullUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error('Download error:', error);
      toast.error(`Failed to open ${label}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Documents"
        description="Browse documents and forms related to your employment"
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="w-5 h-5" />
            Document Categories
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {documentCategories.map((cat) => (
              <Card key={cat.title} className="border">
                <CardContent className="p-4 space-y-3">
                  <div className={`p-3 rounded-xl ${cat.bgColor} w-fit shadow-sm`}>
                    <cat.icon className={`h-5 w-5 ${cat.iconColor}`} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{cat.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{cat.description}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="w-5 h-5" />
            Leave Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, idx) => (
                <Skeleton key={idx} className="h-16 w-full" />
              ))}
            </div>
          ) : leaveDocs.length === 0 ? (
            <div className="text-center py-10">
              <Inbox className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
              <h3 className="text-lg font-semibold mb-1">No Documents Yet</h3>
              <p className="text-sm text-muted-foreground">
                Documents linked to your leave requests will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {leaveDocs.map((doc) => (
                <div
                  key={doc.request_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-lg hover:shadow-sm transition-all"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{doc.leave_type}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.start_date} → {doc.end_date} · {doc.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {doc.attachment && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(doc.attachment, 'attachment')}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Attachment
                      </Button>
                    )}
                    {doc.scanned_form && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(doc.scanned_form, 'scanned form')}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Scanned Form
                      </Button>
                    )}
                    {doc.signed_form_key && !doc.scanned_form && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled
                        title="Signed form pending verification"
                      >
                        <FileCheck className="w-4 h-4 mr-1" />
                        Signed Form
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StaffDocuments;
