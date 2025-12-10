import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Upload, Check, AlertCircle, Database } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface RetractionDatabaseUploadProps {
  onUploadComplete: () => void;
}

export default function RetractionDatabaseUpload({ onUploadComplete }: RetractionDatabaseUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "processing" | "complete" | "error">("idle");
  const [recordCount, setRecordCount] = useState(0);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      toast.error("Please upload an Excel file (.xlsx or .xls)");
      return;
    }

    setIsUploading(true);
    setUploadStatus("uploading");
    setProgress(10);

    try {
      // Upload file to storage
      const fileName = `retraction-watch-${Date.now()}.xlsx`;
      const { error: uploadError } = await supabase.storage
        .from("retraction-watch")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      setProgress(30);
      setUploadStatus("processing");

      // Call edge function to process the file
      const { data, error } = await supabase.functions.invoke("process-retraction-database", {
        body: { fileName },
      });

      if (error) throw error;

      setProgress(100);
      setUploadStatus("complete");
      setRecordCount(data.recordCount || 0);
      toast.success(`Successfully imported ${data.recordCount} retraction records`);
      onUploadComplete();
    } catch (error) {
      console.error("Upload error:", error);
      setUploadStatus("error");
      toast.error("Failed to upload and process the retraction database");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5" />
          Retraction Watch Database
        </CardTitle>
        <CardDescription>
          Upload the Retraction Watch Excel file to enable comprehensive retraction detection for researchers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {uploadStatus === "idle" && (
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
            <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground mb-4">
              Upload the Retraction Watch Excel file (.xlsx)
            </p>
            <Input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              disabled={isUploading}
              className="max-w-xs mx-auto"
            />
          </div>
        )}

        {(uploadStatus === "uploading" || uploadStatus === "processing") && (
          <div className="space-y-4">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">
              {uploadStatus === "uploading" ? "Uploading file..." : "Processing records..."}
            </p>
          </div>
        )}

        {uploadStatus === "complete" && (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-success/10 border border-success/20">
            <Check className="h-5 w-5 text-success" />
            <div>
              <p className="font-medium text-success">Database Imported Successfully</p>
              <p className="text-sm text-muted-foreground">{recordCount.toLocaleString()} retraction records loaded</p>
            </div>
          </div>
        )}

        {uploadStatus === "error" && (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-danger/10 border border-danger/20">
            <AlertCircle className="h-5 w-5 text-danger" />
            <div>
              <p className="font-medium text-danger">Upload Failed</p>
              <p className="text-sm text-muted-foreground">Please try again or check the file format</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setUploadStatus("idle")}>
              Retry
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
