import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer disabled:pointer-events-none disabled:opacity-50 active:translate-y-px",
  {
    variants: {
      variant: {
        primary:
          "bg-[#0F5C5C] text-white shadow-xs hover:bg-[#0B4848]",
        burgundy:
          "bg-[#8C2D38] text-white shadow-xs hover:bg-[#73232D]",
        secondary:
          "bg-[#F1EFE8] text-[#1A2230] border border-[#E4E2DC] hover:bg-[#E7E4DA]",
        outline:
          "border border-[#D5D1C7] bg-white text-[#1A2230] hover:bg-[#F7F6F2] hover:border-[#B9B4A7]",
        ghost:
          "text-[#4B5565] hover:bg-[#EFECE4] hover:text-[#1A2230]",
      },
      size: {
        sm: "h-9 px-3 text-xs",
        md: "h-10 px-4 py-2",
        lg: "h-11 px-5 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
