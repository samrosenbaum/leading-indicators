import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Leading Indicators Coach',
  description: 'Weekly meeting pacing and pipeline generation help for Vercel reps',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
