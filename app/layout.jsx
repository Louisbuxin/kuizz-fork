import "./globals.css";
import ClientLogger from "./components/ClientLogger.jsx";

export const metadata = {
  title: "Kuizz",
  description: "Multiplayer trivia: party mode on the TV, 1v1 duels with Elo",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ClientLogger />
        {children}
      </body>
    </html>
  );
}
