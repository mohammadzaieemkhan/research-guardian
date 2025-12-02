import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollaborationNetwork as NetworkData } from "@/types/researcher";
import { Users } from "lucide-react";

interface CollaborationNetworkProps {
  network: NetworkData;
}

export default function CollaborationNetwork({ network }: CollaborationNetworkProps) {
  const topCollaborators = [...network.nodes]
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Collaboration Network
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Top {topCollaborators.length} frequent collaborators
          </p>
          <div className="space-y-2">
            {topCollaborators.map((collaborator, index) => (
              <div
                key={collaborator.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-semibold text-sm">
                    {index + 1}
                  </span>
                  <span className="font-medium">{collaborator.name}</span>
                </div>
                <span className="text-sm text-muted-foreground">
                  {collaborator.count} {collaborator.count === 1 ? 'paper' : 'papers'}
                </span>
              </div>
            ))}
          </div>
          {network.nodes.length > 10 && (
            <p className="text-xs text-muted-foreground text-center mt-4">
              +{network.nodes.length - 10} more collaborators
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
