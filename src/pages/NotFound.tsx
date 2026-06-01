import { useLocation, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Home, Search, Sparkles, Ghost } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
    setMounted(true);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center relative overflow-hidden">
      {/* Animated Background - subtle in light mode */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[20%] left-[10%] w-96 h-96 rounded-full bg-primary/5 dark:bg-primary/10 blur-[100px] animate-float" />
        <div className="absolute bottom-[20%] right-[10%] w-80 h-80 rounded-full bg-accent/5 dark:bg-accent/10 blur-[100px] animate-float-reverse" />
        <div className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-danger/3 dark:bg-danger/5 blur-[80px] animate-pulse" />
        
        {/* Grid Pattern */}
        <div 
          className="absolute inset-0 opacity-[0.01] dark:opacity-[0.02]"
          style={{
            backgroundImage: `linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <div className={`text-center space-y-8 relative z-10 px-4 ${mounted ? 'animate-blur-in' : 'opacity-0'}`}>
        {/* Animated 404 */}
        <div className="relative">
          <div className="text-[12rem] md:text-[16rem] font-black text-transparent bg-clip-text bg-gradient-to-br from-primary via-accent to-primary animate-gradient-shift leading-none select-none" style={{ backgroundSize: '200% 200%' }}>
            404
          </div>
          {/* Floating Ghost */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <Ghost className="w-20 h-20 text-primary/30 animate-float" />
          </div>
          {/* Glitch effect layers */}
          <div className="absolute inset-0 text-[12rem] md:text-[16rem] font-black text-primary/20 animate-glitch" style={{ clipPath: 'inset(20% 0 30% 0)' }}>
            404
          </div>
        </div>

        {/* Message */}
        <div className="space-y-3 animate-slide-up-fade stagger-2">
          <h1 className="text-3xl md:text-4xl font-bold">
            <span className="text-gradient">Page Not Found</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-md mx-auto">
            Oops! The page you're looking for seems to have vanished into the research void.
          </p>
        </div>

        {/* Sparkles */}
        <div className="flex justify-center gap-4 animate-slide-up-fade stagger-3">
          <Sparkles className="w-5 h-5 text-primary animate-spin-slow" />
          <Sparkles className="w-4 h-4 text-accent animate-spin-slow" style={{ animationDirection: 'reverse' }} />
          <Sparkles className="w-5 h-5 text-primary animate-spin-slow" />
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up-fade stagger-4">
          <Button asChild variant="default" size="lg" className="group glow">
            <Link to="/">
              <Home className="mr-2 h-5 w-5 group-hover:scale-110 transition-transform" />
              Return Home
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="group">
            <Link to="/">
              <Search className="mr-2 h-5 w-5 group-hover:scale-110 transition-transform" />
              Search Researchers
            </Link>
          </Button>
        </div>

        {/* Path info */}
        <p className="text-xs text-muted-foreground animate-slide-up-fade stagger-5">
          Attempted path: <code className="px-2 py-1 rounded bg-muted/50 text-primary">{location.pathname}</code>
        </p>
      </div>
    </div>
  );
};

export default NotFound;
