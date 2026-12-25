"use client";

import dynamic from "next/dynamic";

// The scene needs the browser from its first render.
const Tree = dynamic(() => import("../../components/shared-tree"), { ssr: false });

export default Tree;
