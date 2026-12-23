import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Button, Modal } from "../ui";
import { drawPhoto, MAX_ZOOM, placement, renderPhoto } from "../../hooks/useProfilePhoto.js";
import { useT } from "../../lib/i18n.js";

// The editing frame, in its own pixels. The canvas is drawn at the screen's pixel density and
// shown at up to 18rem; pointer moves are scaled from screen pixels to frame pixels.
const FRAME = 288;
const START = { zoom: 1, x: 0, y: 0 };
const STEP = 12;

const limited = (photo, current, change) => {
  if (!photo) return current;
  const next = typeof change === "function" ? change(current) : { ...current, ...change };
  const place = placement(photo, next, FRAME);
  return { zoom: place.zoom, x: place.x, y: place.y };
};

/**
 * Place a photo in the profile circle before keeping it: drag (or arrow keys) to move it, the
 * slider, the buttons, the wheel or + and − to zoom. Saving makes a 256 px square JPEG.
 *
 * Props: photo ({ image, width, height }, or null when closed), onCancel, onSave(dataUrl).
 * The caller gives each photo its own `key`, so every photo starts centred.
 */
export function PhotoEditor({ photo, onCancel, onSave }) {
  const { t } = useT();
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const [view, setView] = useState(START);
  const [error, setError] = useState("");

  // Every change is limited so the photo always covers the circle.
  const update = (change) => setView((current) => limited(photo, current, change));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !photo) return;
    const pixels = Math.round(FRAME * Math.min(3, window.devicePixelRatio || 1));
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    const context = canvas.getContext("2d");
    if (context) drawPhoto(context, photo, view, FRAME, pixels);
  }, [photo, view]);

  const ratio = () => FRAME / (canvasRef.current?.getBoundingClientRect().width || FRAME);
  const zoomBy = (amount) => update((v) => ({ ...v, zoom: v.zoom + amount }));

  function onPointerDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  }
  function onPointerMove(event) {
    if (!drag.current) return;
    const k = ratio();
    const dx = (event.clientX - drag.current.x) * k;
    const dy = (event.clientY - drag.current.y) * k;
    drag.current = { x: event.clientX, y: event.clientY };
    update((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  }
  const endDrag = () => {
    drag.current = null;
  };
  function onKeyDown(event) {
    const moves = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    };
    if (moves[event.key]) {
      const [dx, dy] = moves[event.key];
      update((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (event.key === "+" || event.key === "=") zoomBy(0.1);
    else if (event.key === "-" || event.key === "_") zoomBy(-0.1);
    else return;
    event.preventDefault();
  }

  // The wheel zooms; it must not scroll the page behind the dialog, so it is not passive.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !photo) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      setView((v) => limited(photo, v, { zoom: v.zoom - Math.sign(event.deltaY) * 0.1 }));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [photo]);

  function save() {
    try {
      onSave(renderPhoto(photo, view, FRAME));
    } catch (problem) {
      setError(problem.message ? t(problem.message) : t("The photo could not be saved."));
    }
  }

  return (
    <Modal
      open={!!photo}
      onClose={onCancel}
      title={t("Adjust your photo")}
      description={t("Drag the photo to move it, and zoom to choose how much of it shows in the circle.")}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {t("Cancel")}
          </Button>
          <Button onClick={save} data-testid="photo-save">
            {t("Save photo")}
          </Button>
        </>
      }
    >
      {photo && (
        <div className="photo-editor">
          <div className="photo-crop">
            <canvas
              ref={canvasRef}
              tabIndex={0}
              role="img"
              aria-label={t("Photo position. Drag, or use the arrow keys to move it; plus and minus zoom.")}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={onKeyDown}
              data-testid="photo-canvas"
            />
          </div>
          <div className="photo-zoom">
            <button type="button" className="photo-zoom-button" onClick={() => zoomBy(-0.2)}>
              <Minus aria-hidden="true" className="size-4" />
              <span className="sr-only">{t("Zoom out")}</span>
            </button>
            <label className="sr-only" htmlFor="photo-zoom">
              {t("Zoom")}
            </label>
            <input
              id="photo-zoom"
              type="range"
              min="1"
              max={MAX_ZOOM}
              step="0.01"
              value={view.zoom}
              onChange={(event) => update({ zoom: Number(event.target.value) })}
              aria-valuetext={`${Math.round(view.zoom * 100)}%`}
            />
            <button type="button" className="photo-zoom-button" onClick={() => zoomBy(0.2)}>
              <Plus aria-hidden="true" className="size-4" />
              <span className="sr-only">{t("Zoom in")}</span>
            </button>
            <button type="button" className="photo-zoom-button" onClick={() => setView(START)}>
              <RotateCcw aria-hidden="true" className="size-4" />
              <span className="sr-only">{t("Reset position and zoom")}</span>
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
