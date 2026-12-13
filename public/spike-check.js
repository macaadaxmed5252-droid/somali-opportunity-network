// T1 spike (removed in T5): a non-React module imports the shared store by the same URL.
import { store } from "/core/spike-store.js";

window.__spike = store;
