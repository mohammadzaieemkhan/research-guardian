import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResearcherData } from "@/types/researcher";
import {
    BarChart3,
    TrendingUp,
    TrendingDown,
    Minus,
    Award,
    AlertTriangle,
    BookOpen,
    Users,
    Trophy,
    Medal
} from "lucide-react";

interface BatchComparisonProps {
    researchers: ResearcherData[];
}

// Get the best/worst values for comparison
const getStats = (researchers: ResearcherData[]) => {
    if (researchers.length === 0) return null;

    const scores = researchers.map(r => r.overallScore);
    const citations = researchers.map(r => r.totalCitations);
    const hIndexes = researchers.map(r => r.hIndex);
    const publications = researchers.map(r => r.totalPublications);
    const retractions = researchers.map(r => r.retractions);

    return {
        avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
        maxScore: Math.max(...scores),
        minScore: Math.min(...scores),
        avgCitations: citations.reduce((a, b) => a + b, 0) / citations.length,
        maxCitations: Math.max(...citations),
        avgHIndex: hIndexes.reduce((a, b) => a + b, 0) / hIndexes.length,
        maxHIndex: Math.max(...hIndexes),
        avgPublications: publications.reduce((a, b) => a + b, 0) / publications.length,
        totalRetractions: retractions.reduce((a, b) => a + b, 0),
    };
};

// Get ranking for a researcher
const getRanking = (researcher: ResearcherData, researchers: ResearcherData[], metric: 'overallScore' | 'totalCitations' | 'hIndex') => {
    const sorted = [...researchers].sort((a, b) => b[metric] - a[metric]);
    return sorted.findIndex(r => r.name === researcher.name) + 1;
};

// Get score color
const getScoreColor = (score: number) => {
    if (score >= 80) return "text-success";
    if (score >= 60) return "text-warning";
    return "text-danger";
};

const getScoreBg = (category: string) => {
    if (category === "green") return "bg-success/10 border-success/30";
    if (category === "yellow") return "bg-warning/10 border-warning/30";
    return "bg-danger/10 border-danger/30";
};

export default function BatchComparison({ researchers }: BatchComparisonProps) {
    if (researchers.length < 2) return null;

    const stats = getStats(researchers);
    if (!stats) return null;

    // Find best performer
    const bestPerformer = [...researchers].sort((a, b) => b.overallScore - a.overallScore)[0];
    const mostCited = [...researchers].sort((a, b) => b.totalCitations - a.totalCitations)[0];
    const highestHIndex = [...researchers].sort((a, b) => b.hIndex - a.hIndex)[0];

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-primary/30 bg-primary/5">
                    <CardContent className="pt-4">
                        <div className="flex items-center gap-2 text-primary mb-1">
                            <Trophy className="h-4 w-4" />
                            <span className="text-xs font-medium">Best Score</span>
                        </div>
                        <p className="text-lg font-bold">{bestPerformer.name.split(' ').slice(0, 2).join(' ')}</p>
                        <p className="text-2xl font-bold text-primary">{bestPerformer.overallScore.toFixed(0)}</p>
                    </CardContent>
                </Card>

                <Card className="border-success/30 bg-success/5">
                    <CardContent className="pt-4">
                        <div className="flex items-center gap-2 text-success mb-1">
                            <TrendingUp className="h-4 w-4" />
                            <span className="text-xs font-medium">Most Citations</span>
                        </div>
                        <p className="text-lg font-bold">{mostCited.name.split(' ').slice(0, 2).join(' ')}</p>
                        <p className="text-2xl font-bold text-success">{mostCited.totalCitations.toLocaleString()}</p>
                    </CardContent>
                </Card>

                <Card className="border-accent/30 bg-accent/5">
                    <CardContent className="pt-4">
                        <div className="flex items-center gap-2 text-accent mb-1">
                            <Medal className="h-4 w-4" />
                            <span className="text-xs font-medium">Highest h-Index</span>
                        </div>
                        <p className="text-lg font-bold">{highestHIndex.name.split(' ').slice(0, 2).join(' ')}</p>
                        <p className="text-2xl font-bold text-accent">{highestHIndex.hIndex}</p>
                    </CardContent>
                </Card>
            </div>

            {/* Comparison Table */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <BarChart3 className="h-5 w-5" />
                        Comparative Analysis
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="text-left py-3 px-2 font-semibold">Researcher</th>
                                    <th className="text-center py-3 px-2 font-semibold">Score</th>
                                    <th className="text-center py-3 px-2 font-semibold">Rank</th>
                                    <th className="text-center py-3 px-2 font-semibold">Publications</th>
                                    <th className="text-center py-3 px-2 font-semibold">Citations</th>
                                    <th className="text-center py-3 px-2 font-semibold">h-Index</th>
                                    <th className="text-center py-3 px-2 font-semibold">Retractions</th>
                                    <th className="text-center py-3 px-2 font-semibold">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {researchers
                                    .sort((a, b) => b.overallScore - a.overallScore)
                                    .map((researcher, index) => {
                                        const rank = index + 1;
                                        const isAboveAvg = researcher.overallScore >= stats.avgScore;

                                        return (
                                            <tr
                                                key={researcher.name}
                                                className={`border-b border-border/50 hover:bg-muted/30 transition-colors ${rank === 1 ? 'bg-primary/5' : ''
                                                    }`}
                                            >
                                                <td className="py-3 px-2">
                                                    <div className="flex items-center gap-2">
                                                        {rank === 1 && <Trophy className="h-4 w-4 text-yellow-500" />}
                                                        {rank === 2 && <Medal className="h-4 w-4 text-gray-400" />}
                                                        {rank === 3 && <Medal className="h-4 w-4 text-amber-600" />}
                                                        <span className="font-medium">{researcher.name}</span>
                                                    </div>
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    <span className={`text-lg font-bold ${getScoreColor(researcher.overallScore)}`}>
                                                        {researcher.overallScore.toFixed(0)}
                                                    </span>
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    <Badge variant="outline" className="font-mono">
                                                        #{rank}
                                                    </Badge>
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <BookOpen className="h-3 w-3 text-muted-foreground" />
                                                        <span>{researcher.totalPublications}</span>
                                                    </div>
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    <span className="font-medium">{researcher.totalCitations.toLocaleString()}</span>
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    <span className="font-medium">{researcher.hIndex}</span>
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    {researcher.retractions > 0 ? (
                                                        <Badge variant="destructive" className="gap-1">
                                                            <AlertTriangle className="h-3 w-3" />
                                                            {researcher.retractions}
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="text-success border-success/50">
                                                            0
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="text-center py-3 px-2">
                                                    <Badge
                                                        className={getScoreBg(researcher.scoreCategory)}
                                                        variant="outline"
                                                    >
                                                        {researcher.scoreCategory === "green" ? "Good" :
                                                            researcher.scoreCategory === "yellow" ? "Caution" : "Risk"}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        );
                                    })}
                            </tbody>
                        </table>
                    </div>

                    {/* Legend */}
                    <div className="mt-4 pt-4 border-t border-border flex flex-wrap gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded bg-success/20 border border-success/30" />
                            <span>Score ≥ 80 (Good)</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded bg-warning/20 border border-warning/30" />
                            <span>Score 60-79 (Caution)</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded bg-danger/20 border border-danger/30" />
                            <span>Score &lt; 60 (Risk)</span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Visual Comparison Bars */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Score Distribution</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    {researchers
                        .sort((a, b) => b.overallScore - a.overallScore)
                        .map((researcher, index) => (
                            <div key={researcher.name} className="space-y-1">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="font-medium truncate max-w-[200px]">
                                        {index === 0 && <Trophy className="h-3 w-3 inline mr-1 text-yellow-500" />}
                                        {researcher.name}
                                    </span>
                                    <span className={`font-bold ${getScoreColor(researcher.overallScore)}`}>
                                        {researcher.overallScore.toFixed(0)}
                                    </span>
                                </div>
                                <div className="h-2 bg-muted rounded-full overflow-hidden">
                                    <div
                                        className={`h-full transition-all duration-500 rounded-full ${researcher.scoreCategory === "green" ? "bg-success" :
                                            researcher.scoreCategory === "yellow" ? "bg-warning" : "bg-danger"
                                            }`}
                                        style={{ width: `${researcher.overallScore}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                </CardContent>
            </Card>
        </div>
    );
}
