import type { Metadata } from 'next';
import { Nunito, Manrope, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { PinGate } from '@/components/PinGate';
import { AppShell } from '@/components/AppShell';

const nunito = Nunito({
  subsets: ['cyrillic', 'latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-display',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['cyrillic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['cyrillic', 'latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'FAMILY LANGUAGE ACADEMY — Семейная языковая академия',
  description:
    'THREE PEOPLE. THREE LANGUAGES. ONE FAMILY. Персональная семейная онлайн-школа английского, тайского и китайского языков с AI-преподавателем.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ru"
      suppressHydrationWarning
      className={`${nunito.variable} ${manrope.variable} ${jetbrainsMono.variable}`}
    >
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
