"use client";

import dynamic from "next/dynamic";

const App = dynamic(() => import("./App"), {
  ssr: false,
  loading: () => <div className="boot">Out of Distribution</div>,
});

export default function ClientRoot() {
  return <App />;
}
