// Components reach services through hooks (npm run check:imports). Profile photos keep no
// state of their own, so this layer only passes on the photo service's functions.
export {
  drawPhoto,
  MAX_ZOOM,
  openPhoto,
  openStoredPhoto,
  placement,
  renderPhoto,
} from "../services/profilePhoto.js";
