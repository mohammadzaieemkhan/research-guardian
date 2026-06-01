import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Quote, Ban, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";

interface MetricsGridProps {
  totalPublications: number;
  totalCitations: number;
  hIndex: number;
  retractions: number;
}

// Animated counter hook
const useCounter = (end: number, duration: number = 1500) => {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    let startTime: number | null = null;
    let animationFrame: number;
    
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      
      // Easing function for smooth animation
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      setCount(Math.floor(easeOutQuart * end));
      
      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };
    
    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration]);
  
  return count;
};

export default function MetricsGrid({
  totalPublications,
  totalCitations,
  hIndex,
  retractions,
}: MetricsGridProps) {
  const [mounted, setMounted] = useState(false);
  
  const animatedPublications = useCounter(totalPublications);
  const animatedCitations = useCounter(totalCitations);
  const animatedHIndex = useCounter(hIndex);
  const animatedRetractions = useCounter(retractions);

  useEffect(() => {
    setMounted(true);
  }, []);

  const metrics = [
    {
      title: "Total Publications",
      value: animatedPublications,
      displayValue: totalPublications,
      icon: FileText,
      color: "text-primary",
      bgColor: "bg-primary/10",
      borderColor: "border-primary/30",
      glowColor: "hover:shadow-[0_0_30px_rgba(168,85,247,0.3)]",
      gradient: "from-primary/20 to-primary/5",
    },
    {
      title: "Total Citations",
      value: animatedCitations,
      displayValue: totalCitations,
      icon: Quote,
      color: "text-accent",
      bgColor: "bg-accent/10",
      borderColor: "border-accent/30",
      glowColor: "hover:shadow-[0_0_30px_rgba(236,72,153,0.3)]",
      gradient: "from-accent/20 to-accent/5",
    },
    {
      title: "h-index",
      value: animatedHIndex,
      displayValue: hIndex,
      icon: TrendingUp,
      color: "text-success",
      bgColor: "bg-success/10",
      borderColor: "border-success/30",
      glowColor: "hover:shadow-[0_0_30px_rgba(34,197,94,0.3)]",
      gradient: "from-success/20 to-success/5",
    },
    {
      title: "Retractions",
      value: animatedRetractions,
      displayValue: retractions,
      icon: Ban,
      color: retractions > 0 ? "text-danger" : "text-muted-foreground",
      bgColor: retractions > 0 ? "bg-danger/10" : "bg-muted/10",
      borderColor: retractions > 0 ? "border-danger/30" : "border-muted/30",
      glowColor: retractions > 0 ? "hover:shadow-[0_0_30px_rgba(239,68,68,0.4)]" : "",
      gradient: retractions > 0 ? "from-danger/20 to-danger/5" : "from-muted/20 to-muted/5",
      pulse: retractions > 0,
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric, index) => {
        const Icon = metric.icon;
        return (
          <Card 
            key={metric.title}
            className={`
              relative overflow-hidden group cursor-default
              border ${metric.borderColor} 
              bg-gradient-to-br ${metric.gradient}
              backdrop-blur-sm
              transition-all duration-500 ease-out
              hover-lift ${metric.glowColor}
              ${mounted ? 'animate-slide-up-fade' : 'opacity-0'}
              ${metric.pulse ? 'animate-pulse-glow' : ''}
            `}
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            {/* Background Animation */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <div className={`absolute inset-0 ${metric.bgColor} animate-pulse`} />
            </div>

            {/* Floating Icon Background */}
            <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity duration-500">
              <Icon className={`w-24 h-24 ${metric.color} animate-float`} />
            </div>

            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
              <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                {metric.title}
              </CardTitle>
              <div className={`p-2 rounded-lg ${metric.bgColor} group-hover:scale-110 transition-transform duration-300`}>
                <Icon className={`h-4 w-4 ${metric.color} group-hover:animate-wiggle`} />
              </div>
            </CardHeader>
            <CardContent className="relative z-10">
              <div 
                className={`text-3xl md:text-4xl font-bold ${metric.color} transition-all duration-300 group-hover:scale-105`}
                style={{
                  textShadow: metric.pulse ? '0 0 15px currentColor' : 'none',
                }}
              >
                {metric.value.toLocaleString()}
              </div>
              
              {/* Progress indicator */}
              <div className="mt-3 h-1 bg-background/50 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${metric.bgColor} rounded-full transition-all duration-1000 ease-out progress-animated`}
                  style={{ 
                    width: `${Math.min((metric.value / Math.max(metric.displayValue, 1)) * 100, 100)}%`,
                    backgroundColor: `hsl(var(--${metric.color.replace('text-', '')}))`,
                  }}
                />
              </div>
            </CardContent>

            {/* Hover Shine Effect */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
