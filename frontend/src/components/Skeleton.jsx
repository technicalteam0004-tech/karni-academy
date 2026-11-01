import React from 'react';

/**
 * Reusable Shimmer Skeleton Component
 * Prevents Cumulative Layout Shift (CLS) and delivers zero-jank instant perception
 */
export const Skeleton = ({ className = '', rounded = 'rounded-xl', ...props }) => {
  return (
    <div
      className={`animate-pulse bg-gradient-to-r from-[#F0E6DF] via-[#FAF4F0] to-[#F0E6DF] bg-[length:200%_100%] ${rounded} ${className}`}
      {...props}
    />
  );
};

export const SkeletonCard = ({ className = '' }) => (
  <div className={`p-5 rounded-2xl bg-white border border-[#F2E6DF] shadow-xs space-y-4 ${className}`}>
    <div className="flex items-center justify-between">
      <Skeleton className="w-20 h-5" rounded="rounded-full" />
      <Skeleton className="w-6 h-6" rounded="rounded-md" />
    </div>
    <Skeleton className="w-3/4 h-6" />
    <div className="flex items-center gap-3 pt-2">
      <Skeleton className="w-24 h-4" />
      <Skeleton className="w-20 h-4" />
    </div>
    <Skeleton className="w-full h-11" rounded="rounded-xl" />
  </div>
);

export const SkeletonRow = ({ columns = 5 }) => (
  <div className="p-4 border-b border-[#F2E6DF] flex items-center justify-between gap-4">
    <div className="flex items-center gap-3 flex-1">
      <Skeleton className="w-10 h-10" rounded="rounded-full" />
      <div className="space-y-1.5 flex-1">
        <Skeleton className="w-1/3 h-4" />
        <Skeleton className="w-1/4 h-3" />
      </div>
    </div>
    <Skeleton className="w-20 h-5" rounded="rounded-full" />
    <Skeleton className="w-16 h-8" rounded="rounded-lg" />
  </div>
);

export const SkeletonTable = ({ rows = 5 }) => (
  <div className="bg-white rounded-2xl border border-[#F2E6DF] overflow-hidden">
    {Array.from({ length: rows }).map((_, i) => (
      <SkeletonRow key={i} />
    ))}
  </div>
);

export const SkeletonGrid = ({ count = 3 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);

export default Skeleton;

