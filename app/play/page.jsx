import { Suspense } from "react";
import PlayerPad from "../components/PlayerPad.jsx";

export default function Page() {
  return (
    <Suspense fallback={<main><p>Chargement…</p></main>}>
      <PlayerPad />
    </Suspense>
  );
}
