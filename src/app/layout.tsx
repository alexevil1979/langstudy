import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { PinGate } from '@/components/PinGate';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'FAMILY LANGUAGE ACADEMY — Семейная языковая академия',
  description:
    'THREE PEOPLE. THREE LANGUAGES. ONE FAMILY. Персональная семейная онлайн-школа английского, тайского и китайского языков с AI-преподавателем.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <PinGate>
            <AppShell>{children}</AppShell>
          </PinGate>
        </ThemeProvider>
      </body>
    </html>
  );
}
