import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database, RefreshCw, CheckCircle, XCircle, Loader2 } from "lucide-react";

const ESTIMATED_TOTAL_RECORDS = 50000;

interface SyncStatus {
  status: 'idle' | 'syncing' | 'success' | 'error';
  message?: string;
  totalRecords?: number;
  failedRecords?: number;
  runId?: string;
  processedCount?: number;
}

export default function DatabaseSyncButton() {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ status: 'idle' });
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopPolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const pollStatus = async (runId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('sync-retraction-database', {
        body: null,
        headers: {},
      });
      
      // Use query params for status check
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sync-retraction-database?action=status&runId=${runId}`,
        {
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
            'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
        }
      );
      
      const statusData = await response.json();
      
      if (statusData.status === 'completed') {
        stopPolling();
        setSyncStatus({
          status: 'success',
          message: `Synced ${statusData.processed_count?.toLocaleString()} records`,
          totalRecords: statusData.processed_count,
          failedRecords: statusData.failed_count,
        });
        toast.success(`Database synced: ${statusData.processed_count?.toLocaleString()} records`);
      } else if (statusData.status === 'failed') {
        stopPolling();
        setSyncStatus({
          status: 'error',
          message: statusData.error_message || 'Sync failed',
        });
        toast.error(`Sync failed: ${statusData.error_message}`);
      } else {
        // Still running - update progress
        const processed = statusData.processed_count || 0;
        setSyncStatus(prev => ({
          ...prev,
          processedCount: processed,
          message: `Processing... ${processed.toLocaleString()} records`,
        }));
      }
    } catch (error) {
      console.error('Error polling status:', error);
    }
  };

  const handleSync = async () => {
    setSyncStatus({ status: 'syncing', message: 'Starting sync...' });
    
    try {
      const { data, error } = await supabase.functions.invoke('sync-retraction-database');
      
      if (error) {
        throw new Error(error.message || 'Failed to start sync');
      }
      
      if (data?.error) {
        throw new Error(data.message || 'Sync failed to start');
      }
      
      if (data?.runId) {
        setSyncStatus({
          status: 'syncing',
          message: 'Sync started, downloading CSV...',
          runId: data.runId,
        });
        
        // Start polling for status
        pollIntervalRef.current = setInterval(() => pollStatus(data.runId), 3000);
      } else {
        // Fallback for immediate response
        setSyncStatus({
          status: 'success',
          message: data.message,
          totalRecords: data.totalRecords,
          failedRecords: data.failedRecords,
        });
        toast.success(`Database synced: ${data.totalRecords?.toLocaleString()} records`);
      }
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
    stopPolling();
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
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{syncStatus.message || 'Syncing...'}</span>
              </div>
              {syncStatus.processedCount !== undefined && (
                <span className="font-medium text-primary">
                  {Math.min(100, Math.round((syncStatus.processedCount / ESTIMATED_TOTAL_RECORDS) * 100))}%
                </span>
              )}
            </div>
            <Progress 
              value={syncStatus.processedCount ? Math.min(100, (syncStatus.processedCount / ESTIMATED_TOTAL_RECORDS) * 100) : 0} 
              className="w-full" 
            />
            <p className="text-xs text-muted-foreground">
              Processing ~{ESTIMATED_TOTAL_RECORDS.toLocaleString()} retraction records...
            </p>
            <Button onClick={handleRetry} variant="ghost" size="sm" className="w-full">
              Cancel
            </Button>
          </div>
        )}

        {syncStatus.status === 'success' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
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
