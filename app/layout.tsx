import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'A&S Stock Guide',
  description: 'Avant-Garde NFT Market Tracker — Real-time floor price comparisons across Web3 marketplaces.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
