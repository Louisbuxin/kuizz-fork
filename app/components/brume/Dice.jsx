"use client";

import { useEffect, useRef, useState } from "react";

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
// How to turn the cube so that this face looks at the player.
const FACING = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };

function Die({ value, throws, spin }) {
  const [x, y] = FACING[value];
  return (
    <div className="br-die" style={{ transform: `rotateX(${x + 360 * throws * 2}deg) rotateY(${y + 360 * throws * spin}deg)` }}>
      {[1, 2, 3, 4, 5, 6].map((face) => (
        <div key={face} className={`br-face br-face-${face}`}>
          {PIPS[face].map((cell) => <i key={cell} style={{ gridArea: `${Math.ceil(cell / 3)} / ${((cell - 1) % 3) + 1}` }} />)}
        </div>
      ))}
    </div>
  );
}

export default function Dice({ dice }) {
  // Dice already on the table do not roll again when the page opens.
  const last = useRef(dice?.id ?? null);
  const [throws, setThrows] = useState(0);
  const [shown, setShown] = useState(dice?.values ?? [3, 4]);
  useEffect(() => {
    if (!dice || dice.id === last.current) return;
    last.current = dice.id;
    setShown(dice.values);
    setThrows((n) => n + 1);
  }, [dice]);
  return (
    <div className={`br-dice ${dice ? "" : "idle"}`} role="img" aria-label={dice ? `Dés : ${dice.values.join(" et ")}` : "Dés"}>
      <Die value={shown[0]} throws={throws} spin={3} />
      <Die value={shown[1]} throws={throws} spin={2} />
    </div>
  );
}
