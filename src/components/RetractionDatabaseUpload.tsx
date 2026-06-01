import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Upload, Check, AlertCircle, Database } from "lucide-react";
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

    if (!file.name.endsWith(".csv")) {
      toast.error("Please upload a CSV file (.csv)");
      return;
    }

    setIsUploading(true);
    setUploadStatus("uploading");
    setProgress(20);

    try {
      // Upload directly to the local Express backend
      const formData = new FormData();
      formData.append("file", file);

      setProgress(40);
      setUploadStatus("processing");

      const response = await fetch("http://localhost:3000/api/upload/retraction-watch", {
        method: "POST",
        body: formData,
      });

      setProgress(80);

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `Upload failed: HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error || "Processing failed");
      }

      setProgress(100);
      setUploadStatus("complete");
      setRecordCount(data.recordCount || 0);
      toast.success(`Successfully imported ${(data.recordCount || 0).toLocaleString()} retraction records`);
      onUploadComplete();
    } catch (error) {
      console.error("Upload error:", error);
      setUploadStatus("error");
      toast.error(error instanceof Error ? error.message : "Failed to upload and process the retraction database");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5" />
          Upload Retraction Watch CSV
        </CardTitle>
        <CardDescription>
          Upload the Retraction Watch CSV file to enable comprehensive retraction detection for researchers. The file is parsed and stored in the local PostgreSQL database.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {uploadStatus === "idle" && (
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
            <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground mb-4">
              Upload the Retraction Watch CSV file (.csv)
            </p>
            <Input
              type="file"
              accept=".csv"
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
              {uploadStatus === "uploading" ? "Uploading file..." : "Processing and inserting records into database..."}
            </p>
          </div>
        )}

        {uploadStatus === "complete" && (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-success/10 border border-success/20">
            <Check className="h-5 w-5 text-success" />
            <div>
              <p className="font-medium text-success">Database Imported Successfully</p>
              <p className="text-sm text-muted-foreground">{recordCount.toLocaleString()} retraction records loaded into local database</p>
            </div>
          </div>
        )}

        {uploadStatus === "error" && (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div className="flex-1">
              <p className="font-medium text-destructive">Upload Failed</p>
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
