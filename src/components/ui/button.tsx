import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 leading-normal active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-[#1E263B] text-[#DCE3EF] hover:bg-[#303D59] active:bg-[#111522] dark:bg-[#DCE3EF] dark:text-[#111522] dark:hover:bg-[#98A9C4] dark:active:bg-[#DCE3EF] shadow-sm",
        violet:
          "bg-[#303D59] text-[#DCE3EF] hover:bg-[#536684] active:bg-[#1E263B] dark:bg-[#536684] dark:text-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:hover:text-[#111522] dark:active:bg-[#303D59] shadow-sm",
        outline:
          "border border-border bg-card text-foreground hover:bg-secondary hover:text-secondary-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost:
          "text-muted-foreground hover:bg-secondary hover:text-foreground",
        destructive:
          "bg-red-500/12 text-red-600 dark:text-red-400 border border-red-500/25 hover:bg-red-500/20",
        link: "text-[#1E263B] dark:text-[#DCE3EF] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 min-h-[40px] px-4 py-2.5 text-sm",
        xs: "h-7 min-h-[28px] px-2.5 py-1 text-xs rounded-lg",
        sm: "h-8.5 min-h-[34px] px-3 py-1.5 text-xs rounded-lg",
        lg: "h-12 min-h-[48px] px-6 py-3 text-base font-bold rounded-xl",
        icon: "h-10 w-10 min-h-[40px] min-w-[40px] p-0",
        "icon-xs": "h-6 w-6 min-h-[24px] min-w-[24px] p-0 rounded-lg",
        "icon-sm": "h-7 w-7 min-h-[28px] min-w-[28px] p-0 rounded-lg",
        "icon-lg": "h-11 w-11 min-h-[44px] min-w-[44px] p-0 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
