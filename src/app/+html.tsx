import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#141413" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="My Vocab" />
        <link rel="manifest" href="/english-vocab-app/manifest.json" />
        <link rel="apple-touch-icon" href="/english-vocab-app/icon-192.png" />
        <ScrollViewStyleReset />
        <style>{`
          html, body, #root {
            height: 100%;
            height: 100dvh;
          }
        `}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
