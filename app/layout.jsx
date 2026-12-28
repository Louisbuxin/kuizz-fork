import "./globals.css";
import "./brume.css";
import Backdrop from "./components/Backdrop.jsx";
import ClientLogger from "./components/ClientLogger.jsx";
import PwaRegister from "./components/PwaRegister.jsx";

export const metadata = {
  title: "Kuizz",
  description: "Quiz multijoueur : mode soirée sur la TV, duels 1v1 avec classement Elo",
  applicationName: "Kuizz",
  appleWebApp: {
    capable: true,
    title: "Kuizz",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#150a33",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Unbounded:wght@900&family=Space+Grotesk:wght@500;700&display=swap"
        />
      </head>
      <body>
        <Backdrop />
        <ClientLogger />
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
