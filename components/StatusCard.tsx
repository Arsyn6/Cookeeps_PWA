import React from "react";

interface StatusCardProps {
  title: string;
  value: string | number;
}
export default function StatusCard({ title, value }: StatusCardProps) {
  return (
      <div className="bg-brand-surface p-4 rounded-2xl border border-brand-neutral/10 shadow-sm shadow-brand-neutral/40 aspect-[2/1] flex flex-col justify-between w-full">
        
        {/* Title */}
        <div>
          <p className="text-sm font-semibold text-brand-primary tracking-tight">
            {title}
          </p>
        </div>

        {/* Value */}
        <div className="flex items-center justify-center my-auto w-full">
          <p className="text-5xl font-bold font-data text-brand-primary">
            {value}
          </p>
        </div>
      </div>
  );
}