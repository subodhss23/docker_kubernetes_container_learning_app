import '@fontsource-variable/archivo/index.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/400-italic.css';
import '@fontsource/source-serif-4/600.css';
import './globals.css';

export const metadata = {
  title: 'STEVEDORE — container ops simulator',
  description:
    'A 100-hour, hands-on container and Kubernetes operations simulator. Run the platform, get paged, fix it, roll it back, restore it.',
  applicationName: 'STEVEDORE',
};

export const viewport = {
  themeColor: '#0B0F0E',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
