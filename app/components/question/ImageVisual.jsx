"use client";

export default function ImageVisual({ visual }) {
  return <img className="question-image" src={visual} alt="Image à identifier" width={900} height={600} />;
}
