import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium 
   ring-offset-background transition-all duration-300 ease-out
   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 
   disabled:pointer-events-none disabled:opacity-50 
   [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0
   relative overflow-hidden group`,
  {
    variants: {
      variant: {
        default: `bg-gradient-to-r from-primary to-primary/90 text-primary-foreground 
                  hover:from-primary/90 hover:to-primary 
                  hover:shadow-[0_0_25px_rgba(168,85,247,0.4)] 
                  hover:-translate-y-0.5 hover:scale-[1.02]
                  active:scale-[0.98] active:translate-y-0`,
        destructive: `bg-gradient-to-r from-destructive to-destructive/90 text-destructive-foreground 
                      hover:from-destructive/90 hover:to-destructive
                      hover:shadow-[0_0_25px_rgba(239,68,68,0.4)]
                      hover:-translate-y-0.5 hover:scale-[1.02]
                      active:scale-[0.98] active:translate-y-0`,
        outline: `border border-border/50 bg-background/50 backdrop-blur-sm
                  hover:bg-accent/20 hover:text-accent-foreground hover:border-accent/50
                  hover:shadow-[0_0_20px_rgba(168,85,247,0.2)]
                  hover:-translate-y-0.5
                  active:scale-[0.98] active:translate-y-0`,
        secondary: `bg-secondary text-secondary-foreground 
                    hover:bg-secondary/80 
                    hover:shadow-[0_0_20px_rgba(168,85,247,0.2)]
                    hover:-translate-y-0.5
                    active:scale-[0.98] active:translate-y-0`,
        ghost: `hover:bg-accent/20 hover:text-accent-foreground
                hover:-translate-y-0.5
                active:scale-[0.98] active:translate-y-0`,
        link: `text-primary underline-offset-4 hover:underline
               hover:text-primary/80`,
        glow: `bg-gradient-to-r from-primary via-accent to-primary bg-[length:200%_100%]
               text-primary-foreground
               hover:animate-gradient-shift
               hover:shadow-[0_0_30px_rgba(168,85,247,0.5),0_0_60px_rgba(236,72,153,0.3)]
               hover:-translate-y-1 hover:scale-[1.03]
               active:scale-[0.98] active:translate-y-0`,
        cyber: `bg-background border border-primary/50 text-primary
                before:absolute before:inset-0 before:bg-primary/10 before:translate-x-[-100%]
                hover:before:translate-x-0 before:transition-transform before:duration-300
                hover:border-primary hover:shadow-[0_0_20px_rgba(168,85,247,0.4),inset_0_0_20px_rgba(168,85,247,0.1)]
                hover:-translate-y-0.5
                active:scale-[0.98] active:translate-y-0`,
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp 
        className={cn(buttonVariants({ variant, size, className }))} 
        ref={ref} 
        {...props}
      >
        {/* Shine Effect */}
        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 pointer-events-none" />
        
        {/* Ripple Effect on Click */}
        <span className="absolute inset-0 rounded-md pointer-events-none">
          <span className="absolute inset-0 rounded-md bg-white/10 scale-0 group-active:scale-100 transition-transform duration-150" />
        </span>
        
        {/* Content */}
        <span className="relative z-10 flex items-center justify-center gap-2">
          {children}
        </span>
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
