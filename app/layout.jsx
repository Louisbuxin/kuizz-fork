import "./globals.css";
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
  themeColor: "#3b1d6e",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <ClientLogger />
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
