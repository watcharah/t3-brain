import { syncVault } from "./wiki.mjs";
setInterval(() => {
  try {
    syncVault();
  } catch (e) {
    if (e.code !== "EEXIST") console.error("Wiki sync:", e.message);
  }
}, 15000);
