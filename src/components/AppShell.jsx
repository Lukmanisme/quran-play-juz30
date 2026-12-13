import React from 'react';

export default function AppShell({ children, wide = false }) {
  return (
    <div className="min-h-[100dvh] w-full nusantara-canvas text-tinta border-t-4 border-sampul flex justify-center">
      <div
        className={`w-full min-h-[100dvh] flex flex-col ${
          wide ? 'max-w-md md:max-w-3xl' : 'max-w-md md:max-w-2xl'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
