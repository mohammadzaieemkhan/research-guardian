import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Database, RefreshCw, CheckCircle, XCircle, Loader2 } from "lucide-react";

const ESTIMATED_TOTAL_RECORDS = 50000;
const API_BASE = "http://localhost:3000";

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
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
      const response = await fetch(`${API_BASE}/api/sync-retraction-database`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', runId }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch sync status: HTTP ${response.status}`);
      }

      const statusData = await response.json();

      if (statusData.error) {
        throw new Error(statusData.message || 'Failed to fetch sync status');
      }

      if (statusData.status === 'completed') {
        stopPolling();
        setSyncStatus({
          status: 'success',
          message: `Synced ${statusData.processed_count?.toLocaleString()} records`,
          totalRecords: statusData.processed_count,
          failedRecords: statusData.failed_count,
        });
        toast.success(`Database synced: ${statusData.processed_count?.toLocaleString()} records loaded`);
      } else if (statusData.status === 'failed') {
        stopPolling();
        setSyncStatus({
          status: 'error',
          message: statusData.error_message || 'Sync failed',
        });
        toast.error(`Sync failed: ${statusData.error_message}`);
      } else {
        const processed = statusData.processed_count || 0;
        const statusMsg = statusData.error_message; // used as progress message during running
        setSyncStatus((prev) => ({
          ...prev,
          processedCount: processed,
          message: statusMsg || `Processing... ${processed.toLocaleString()} records`,
        }));
      }
    } catch (error) {
      console.error('Error polling sync status:', error);
    }
  };

  const handleSync = async () => {
    setSyncStatus({ status: 'syncing', message: 'Starting sync from local CSV...' });

    try {
      const response = await fetch(`${API_BASE}/api/sync-retraction-database`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `Failed to start sync: HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.message || 'Sync failed to start');
      }

      if (data.runId) {
        setSyncStatus({
          status: 'syncing',
          message: 'Sync started — reading local CSV dataset...',
          runId: data.runId,
        });

        // Start polling for status every 3 seconds
        pollIntervalRef.current = setInterval(() => pollStatus(data.runId), 3000);
      } else {
        // Immediate response (already running etc.)
        setSyncStatus({
          status: 'success',
          message: data.message,
          totalRecords: data.totalRecords,
          failedRecords: data.failedRecords,
        });
        toast.success(data.message || 'Sync complete');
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
          Load the local Retraction Watch CSV file into the PostgreSQL database. Required before retraction checks will work.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {syncStatus.status === 'idle' && (
          <Button onClick={handleSync} className="w-full" variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Load Retraction Database from CSV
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
              value={syncStatus.processedCount ? Math.min(100, (syncStatus.processedCount / ESTIMATED_TOTAL_RECORDS) * 100) : 5}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Processing ~{ESTIMATED_TOTAL_RECORDS.toLocaleString()} retraction records from local CSV...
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
              <span className="font-medium">Database Loaded Successfully</span>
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
              Reload Database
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
