import React from "react";

interface StatusCardProps {
  title: string;
  value: string | number;
  subtext: string;
}
export default function StatusCard({ title, value, subtext }: StatusCardProps) {
  return (
    /* Changed to aspect-square and added flex utilities to distribute content beautifully */
    <div className="bg-brand-surface p-4 rounded-2xl border border-brand-neutral/10 shadow-sm aspect-square flex flex-col justify-between w-full">
      
      {/* Top Section: Title */}
      <div>
        <p className="text-sm font-semibold text-brand-neutral/80 tracking-tight">
          {title}
        </p>
      </div>

      {/* Middle Section: Sized-up Highlight Value */}
      <div className="flex items-center justify-center my-auto w-full">
        <p className="text-5xl font-bold font-mono text-brand-primary">
          {value}
        </p>
      </div>

      {/* Bottom Section: Subtext */}
      <div className="flex items-center justify-center w-full">
        <p className="text-xs text-brand-neutral/60 leading-normal">
          {subtext}
        </p>
      </div>

    </div>
  );
}