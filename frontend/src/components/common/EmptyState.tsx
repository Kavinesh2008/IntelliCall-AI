import React from 'react';
import { Inbox } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, icon, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0B100E]/60 px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#151E19] text-[#20E58B]">
      {icon || <Inbox className="h-5 w-5" />}
    </div>
    <h4 className="font-display text-sm font-semibold text-[#F5F8F6]">{title}</h4>
    <p className="mt-1 max-w-md text-xs text-[#9BAAA2]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
