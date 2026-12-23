"use client";

import dynamic from "next/dynamic";

// The original app reads the URL hash and saved progress on first render.
const Shipmas = dynamic(() => import("./app"), { ssr: false });

export default Shipmas;
