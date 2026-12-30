// The one desk that the page and its assistant share.
import { Desk } from "./desk.js";

function storage() {
  try { return typeof document === "undefined" ? null : window.localStorage; } catch { return null; }
}
export const desk = new Desk(storage());
