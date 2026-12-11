import React from 'react';
import { Inbox } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, icon, action }) => (
  <div className="neu-inset flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
    <div className="neu-dock mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-[#22D3EE] cyan-glow-ring">
      {icon || <Inbox className="h-6 w-6" />}
    </div>
    <h4 className="font-display text-lg font-bold text-[#F8FAFC]">{title}</h4>
    <p className="mt-1.5 max-w-md text-[15px] font-medium text-[#A5B4C8]">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
