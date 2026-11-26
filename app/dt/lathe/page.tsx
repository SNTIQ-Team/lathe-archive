import type { Metadata } from 'next';
import { preload } from 'react-dom';
import pdfjsPackage from 'pdfjs-dist/package.json';
import LatheModule from '@/modules/lathe/LatheModule';

const DESCRIPTION =
  'Complete the German legal aid declaration (form ZP 1a) in your browser and download the filled PDF.';

export const metadata: Metadata = {
  title: 'SNTIQ Lathe',
  description: DESCRIPTION,
  alternates: { canonical: 'https://sntiq.com/dt/lathe' },
};

export default function LathePage() {
  // The blank form for the live preview downloads alongside the scripts
  // (fetched by PdfViewer with the same credentials mode).
  preload('/dt/lathe/forms/zp1a.pdf', { as: 'fetch', crossOrigin: 'anonymous' });
  // The pdf.js worker (a module worker, same URL as PdfViewer builds) starts
  // downloading now instead of after the pdf.js library has loaded.
  preload(`/pdfjs/${pdfjsPackage.version}/pdf.worker.min.mjs`, { as: 'fetch', crossOrigin: 'anonymous' });
  return <LatheModule />;
}
