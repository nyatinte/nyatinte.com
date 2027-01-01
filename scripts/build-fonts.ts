import { buildFontSubset } from "./font-subset";

const hash = await buildFontSubset();
console.log(`subset fonts: ${hash}`);
