import { getAllDecks } from "../../lib/slides/decks";
import type { PageLoad } from "./$types";

export const load: PageLoad = () => ({ decks: getAllDecks() });
