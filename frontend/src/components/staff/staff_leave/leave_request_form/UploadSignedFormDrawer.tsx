import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../ui/dialog';
import { Button } from '../../../ui/button';
import { Input } from '../../../ui/input';
import { Label } from '../../../ui/label';
import { toast } from 'sonner';
import { leaveService } from '../../../../services/leave';
import { Loader2, UploadCloud } from 'lucide-react';

interface UploadSignedFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requestId: number | null;
  onUploaded?: () => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const UploadSignedFormDrawer: React.FC<UploadSignedFormDrawerProps> = ({
  open,
  onOpenChange,
  requestId,
  onUploaded,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const resetState = () => {
    setFile(null);
    setError(null);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) {
      setFile(null);
      setError(null);
      return;
    }

    if (selected.size > MAX_FILE_BYTES) {
      setError('File size must be smaller than 5 MB.');
      setFile(null);
      return;
    }

    setFile(selected);
    setError(null);
  };

  const handleUpload = async () => {
    if (!requestId) {
      toast.error('Request not found.');
      return;
    }

    if (!file) {
      setError('Please select the scanned form to upload.');
      return;
    }

    try {
      setUploading(true);
      const result = await leaveService.uploadSignedForm(requestId, file);
      if ('error' in result) {
        toast.error(result.error);
        return;
      }

      toast.success('Signed form uploaded. HR will review it shortly.');
      onUploaded?.();
      resetState();
      onOpenChange(false);
    } catch (error) {
      console.error('Upload signed form error:', error);
      toast.error('Failed to upload signed form. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!uploading) {
          if (!next) resetState();
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Upload Signed Leave Form</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg border border-dashed p-4 text-sm">
            <p className="font-medium mb-2 flex items-center gap-2">
              <UploadCloud className="h-4 w-4" />
              Steps to complete
            </p>
            <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
              <li>Download the pre-filled form and print it.</li>
              <li>Collect all required physical signatures.</li>
              <li>Scan the signed form (PDF or clear photo).</li>
              <li>Upload the signed copy here for HR verification.</li>
            </ol>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signed-form-upload">Signed form</Label>
            <Input
              id="signed-form-upload"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              disabled={uploading}
            />
            <p className="text-xs text-muted-foreground">
              Accepted formats: PDF, JPG, PNG — max size 5 MB.
            </p>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </div>

        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            onClick={() => {
              resetState();
              onOpenChange(false);
            }}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={uploading || !file}>
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              'Upload Signed Form'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UploadSignedFormDrawer;

