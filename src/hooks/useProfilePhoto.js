// Components reach services through hooks (npm run check:imports). The profile photo has no
// state of its own, so this hook layer only passes on the service's resize function.
export { prepareProfilePhoto } from "../services/profilePhoto.js";
