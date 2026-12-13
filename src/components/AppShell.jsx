import React from 'react';

export default function AppShell({ children, wide = false }) {
  return (
    <div className="min-h-[100dvh] w-full nusantara-canvas text-tinta border-t-4 border-sampul flex justify-center">
      <div
        className={`w-full min-h-[100dvh] flex flex-col ${
          wide ? 'max-w-md md:max-w-4xl lg:max-w-6xl' : 'max-w-md md:max-w-3xl lg:max-w-5xl'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
