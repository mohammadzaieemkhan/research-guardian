import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Search, Loader2, Sparkles, Zap } from "lucide-react";

interface ResearcherInputProps {
  onSubmit: (type: string, value: string) => void;
  isLoading: boolean;
}

export default function ResearcherInput({ onSubmit, isLoading }: ResearcherInputProps) {
  const [inputType, setInputType] = useState("url");
  const [inputValue, setInputValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onSubmit(inputType, inputValue.trim());
    }
  };

  return (
    <Card className={`
      w-full max-w-2xl relative overflow-hidden
      bg-card/80 backdrop-blur-xl
      border-border/50 
      transition-all duration-500
      ${isFocused ? 'glow border-primary/50' : 'hover:border-primary/30'}
      ${mounted ? 'animate-scale-in' : 'opacity-0'}
    `}>
      {/* Animated Border */}
      <div className="absolute inset-0 rounded-lg overflow-hidden pointer-events-none">
        <div className={`
          absolute inset-[-1px] rounded-lg
          bg-gradient-to-r from-primary via-accent to-primary
          bg-[length:200%_100%]
          ${isFocused ? 'animate-gradient-shift opacity-100' : 'opacity-0'}
          transition-opacity duration-500
        `} />
        <div className="absolute inset-[1px] rounded-lg bg-card" />
      </div>

      {/* Background Particles - visible in dark mode only */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none hidden dark:block">
        <div className="absolute top-4 left-4 w-2 h-2 rounded-full bg-primary/30 animate-float" />
        <div className="absolute top-8 right-8 w-1.5 h-1.5 rounded-full bg-accent/30 animate-float-reverse" />
        <div className="absolute bottom-6 left-1/4 w-1 h-1 rounded-full bg-chart-5/40 animate-bounce-subtle" />
        <div className="absolute bottom-10 right-1/3 w-2 h-2 rounded-full bg-primary/20 animate-float" style={{ animationDelay: '1s' }} />
      </div>

      <CardHeader className="relative z-10">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className={`
              p-2 rounded-lg bg-primary/10 
              transition-all duration-300
              ${isFocused ? 'scale-110 bg-primary/20' : ''}
            `}>
              <Search className={`h-5 w-5 text-primary ${isLoading ? 'animate-spin' : 'animate-bounce-subtle'}`} />
            </div>
            {isFocused && (
              <div className="absolute inset-0 rounded-lg bg-primary/20 animate-ping" />
            )}
          </div>
          <div>
            <CardTitle className="text-xl md:text-2xl text-gradient">
              Analyze Researcher
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Enter a Google Scholar profile to begin analysis
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-2 relative z-10">
        <form onSubmit={handleSubmit} className="space-y-5">
          <Tabs value={inputType} onValueChange={setInputType} className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-background/50 backdrop-blur-sm border border-border/30">
              <TabsTrigger 
                value="url" 
                className="transition-all duration-300 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg"
              >
                <Sparkles className="w-3 h-3 mr-1.5 opacity-70" />
                Scholar URL
              </TabsTrigger>
              <TabsTrigger 
                value="scholar_id"
                className="transition-all duration-300 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg"
              >
                <Zap className="w-3 h-3 mr-1.5 opacity-70" />
                Scholar ID
              </TabsTrigger>
            </TabsList>

            <TabsContent value="url" className="space-y-3 mt-4 animate-slide-up-fade">
              <Label htmlFor="url" className="text-sm font-medium flex items-center gap-2">
                Google Scholar URL
                <span className="text-xs text-muted-foreground">(Profile page)</span>
              </Label>
              <div className="relative group">
                <Input
                  id="url"
                  placeholder="https://scholar.google.com/citations?user=..."
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  disabled={isLoading}
                  className={`
                    h-12 text-base
                    bg-background/50 backdrop-blur-sm
                    border-border/50 
                    transition-all duration-300
                    focus:border-primary focus:ring-2 focus:ring-primary/20
                    placeholder:text-muted-foreground/50
                    ${isLoading ? 'animate-pulse' : ''}
                  `}
                />
                {/* Input Glow Effect */}
                <div className={`
                  absolute inset-0 -z-10 rounded-md blur-md
                  bg-primary/20
                  transition-opacity duration-300
                  ${isFocused ? 'opacity-100' : 'opacity-0'}
                `} />
              </div>
            </TabsContent>

            <TabsContent value="scholar_id" className="space-y-3 mt-4 animate-slide-up-fade">
              <Label htmlFor="scholar_id" className="text-sm font-medium flex items-center gap-2">
                Google Scholar ID
                <span className="text-xs text-muted-foreground">(User identifier)</span>
              </Label>
              <div className="relative group">
                <Input
                  id="scholar_id"
                  placeholder="e.g., abc123DEF"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  disabled={isLoading}
                  className={`
                    h-12 text-base
                    bg-background/50 backdrop-blur-sm
                    border-border/50 
                    transition-all duration-300
                    focus:border-primary focus:ring-2 focus:ring-primary/20
                    placeholder:text-muted-foreground/50
                    ${isLoading ? 'animate-pulse' : ''}
                  `}
                />
                <div className={`
                  absolute inset-0 -z-10 rounded-md blur-md
                  bg-primary/20
                  transition-opacity duration-300
                  ${isFocused ? 'opacity-100' : 'opacity-0'}
                `} />
              </div>
            </TabsContent>
          </Tabs>

          <Button 
            type="submit" 
            className={`
              w-full h-12 text-base font-semibold
              relative overflow-hidden group
              bg-gradient-to-r from-primary to-accent
              hover:from-primary/90 hover:to-accent/90
              transition-all duration-300
              ${!isLoading && inputValue.trim() ? 'hover-lift glow' : ''}
            `}
            disabled={isLoading || !inputValue.trim()}
          >
            {/* Button Shine Effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
            
            <span className="relative z-10 flex items-center justify-center gap-2">
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="typing">Analyzing</span>
                </>
              ) : (
                <>
                  <Search className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  <span>Analyze Researcher</span>
                  <Sparkles className="h-4 w-4 opacity-70 group-hover:animate-spin-slow" />
                </>
              )}
            </span>

            {/* Ripple Effect Container */}
            {!isLoading && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-md">
                <div className="absolute inset-0 bg-white/10 scale-0 group-active:scale-100 transition-transform duration-300 rounded-full" />
              </div>
            )}
          </Button>
        </form>

        {/* Hint Text */}
        <p className="text-xs text-muted-foreground text-center mt-4 animate-slide-up-fade stagger-3">
          Paste a researcher's Google Scholar profile URL or enter their Scholar ID
        </p>
      </CardContent>
    </Card>
  );
}
