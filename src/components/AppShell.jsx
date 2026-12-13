import React from 'react';

export default function AppShell({ children }) {
  return (
    <div className="min-h-[100dvh] w-full nusantara-canvas text-tinta border-t-4 border-sampul flex flex-col">
      <div className="w-full min-h-[100dvh] flex flex-col">
        {children}
      </div>
    </div>
  );
}
