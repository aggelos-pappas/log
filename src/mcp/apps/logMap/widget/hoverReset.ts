const MAP_FIELD = '[role="group"][aria-label="Map"]';
const VIEW_RAIL = '[aria-label="Sort the map"]';

export function resetMapHoverOnViewChange(doc: Document): () => void {
  const view = doc.defaultView;
  if (!view) return () => {};
  const onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof view.Element) || target.closest(VIEW_RAIL) === null) return;
    doc.querySelector(MAP_FIELD)?.dispatchEvent(new view.Event("pointerleave"));
  };
  doc.addEventListener("click", onClick, true);
  return () => doc.removeEventListener("click", onClick, true);
}
