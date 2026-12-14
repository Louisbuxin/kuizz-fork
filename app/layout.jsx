import "./globals.css";
import ClientLogger from "./components/ClientLogger.jsx";

export const metadata = {
  title: "Kuizz",
  description: "Quiz multijoueur : mode soirée sur la TV, duels 1v1 avec classement Elo",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <ClientLogger />
        {children}
      </body>
    </html>
  );
}
