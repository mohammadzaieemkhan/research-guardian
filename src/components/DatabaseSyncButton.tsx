import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database, RefreshCw, CheckCircle, XCircle, Loader2 } from "lucide-react";

interface SyncStatus {
  status: 'idle' | 'syncing' | 'success' | 'error';
  message?: string;
  totalRecords?: number;
  failedRecords?: number;
}

export default function DatabaseSyncButton() {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ status: 'idle' });

  const handleSync = async () => {
    setSyncStatus({ status: 'syncing', message: 'Connecting to GitLab...' });
    
    try {
      const { data, error } = await supabase.functions.invoke('sync-retraction-database');
      
      if (error) {
        throw new Error(error.message || 'Failed to sync database');
      }
      
      if (data?.error) {
        throw new Error(data.message || 'Sync failed');
      }
      
      setSyncStatus({
        status: 'success',
        message: data.message,
        totalRecords: data.totalRecords,
        failedRecords: data.failedRecords,
      });
      
      toast.success(`Database synced: ${data.totalRecords?.toLocaleString()} records`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setSyncStatus({
        status: 'error',
        message,
      });
      toast.error(`Sync failed: ${message}`);
    }
  };

  const handleRetry = () => {
    setSyncStatus({ status: 'idle' });
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Database className="h-5 w-5" />
          Retraction Watch Database
        </CardTitle>
        <CardDescription>
          Sync the latest retraction data from GitLab
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {syncStatus.status === 'idle' && (
          <Button onClick={handleSync} className="w-full" variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Sync Database
          </Button>
        )}

        {syncStatus.status === 'syncing' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{syncStatus.message || 'Syncing...'}</span>
            </div>
            <Progress value={undefined} className="w-full" />
            <p className="text-xs text-muted-foreground">
              This may take a few minutes for large datasets...
            </p>
          </div>
        )}

        {syncStatus.status === 'success' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-success">
              <CheckCircle className="h-5 w-5" />
              <span className="font-medium">Sync Complete</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                {syncStatus.totalRecords?.toLocaleString()} records
              </Badge>
              {syncStatus.failedRecords && syncStatus.failedRecords > 0 && (
                <Badge variant="destructive">
                  {syncStatus.failedRecords} failed
                </Badge>
              )}
            </div>
            <Button onClick={handleRetry} variant="outline" size="sm" className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Sync Again
            </Button>
          </div>
        )}

        {syncStatus.status === 'error' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              <span className="font-medium">Sync Failed</span>
            </div>
            <p className="text-sm text-muted-foreground">
              {syncStatus.message}
            </p>
            <Button onClick={handleSync} variant="outline" size="sm" className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
