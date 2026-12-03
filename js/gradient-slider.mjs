export function renderGradientSliderBar(bar, stops, offsets, activeIndex = 0) {
  const positions = stops.map((color, index) => ({
    color,
    offset: offsets[index],
    index
  }));
  const sorted = positions.slice().sort((a, b) => a.offset - b.offset);
  bar.style.background = `linear-gradient(90deg, ${sorted.map(stop => `${stop.color} ${stop.offset}%`).join(", ")})`;
  bar.replaceChildren();

  for (let index = 0; index < stops.length - 1; index++) {
    const midpoint = Math.round((offsets[index] + offsets[index + 1]) / 2);
    const diamond = document.createElement("button");
    diamond.type = "button";
    diamond.className = "grad-midpoint-diamond";
    diamond.dataset.gradientMidpoint = String(index);
    diamond.style.left = `${midpoint}%`;
    diamond.setAttribute("aria-label", `Gradient midpoint between stop ${index + 1} and ${index + 2} (${midpoint}%)`);
    bar.append(diamond);
  }

  stops.forEach((color, index) => {
    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = `grad-stop-thumb${index === activeIndex ? " is-active" : ""}`;
    thumb.dataset.gradientStop = String(index);
    thumb.style.left = `${offsets[index]}%`;
    thumb.style.backgroundColor = color;
    thumb.setAttribute("aria-label", `Gradient stop ${index + 1} (${offsets[index]}%)`);
    bar.append(thumb);
  });
}

export function bindGradientSliderBar(bar, {
  getModel,
  setActiveIndex,
  blendColors,
  onSelect,
  onChange,
  onCommit,
  maxStops = 4
}) {
  if (!bar) return;

  bar.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    const model = getModel();
    const { stops, offsets } = model;
    const midpoint = event.target.closest?.("[data-gradient-midpoint]");
    const thumb = event.target.closest?.("[data-gradient-stop]");
    const rect = bar.getBoundingClientRect();
    const getPercent = clientX => Math.max(0, Math.min(100, Math.round(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 100
    )));

    if (midpoint) {
      event.preventDefault();
      const index = Number(midpoint.dataset.gradientMidpoint);
      const initialLeft = offsets[index];
      const initialRight = offsets[index + 1];
      const initialMid = (initialLeft + initialRight) / 2;
      const update = clientX => {
        const delta = getPercent(clientX) - initialMid;
        offsets[index] = Math.max(0, Math.min(100, Math.round(initialLeft + delta)));
        offsets[index + 1] = Math.max(0, Math.min(100, Math.round(initialRight + delta)));
        onChange({ action: "midpoint", index, rebuildSwatches: false });
      };
      beginDrag(bar, event.pointerId, update, () => onCommit({ action: "midpoint", index }));
      return;
    }

    if (!thumb && stops.length < maxStops) {
      event.preventDefault();
      const percent = getPercent(event.clientX);
      let insertAt = offsets.findIndex(offset => percent < offset);
      if (insertAt < 0) insertAt = stops.length;
      const leftIndex = Math.max(0, insertAt - 1);
      const rightIndex = Math.min(stops.length - 1, insertAt);
      const span = Math.max(1, offsets[rightIndex] - offsets[leftIndex]);
      const fraction = Math.max(0, Math.min(1, (percent - offsets[leftIndex]) / span));
      const color = blendColors(stops[leftIndex], stops[rightIndex], fraction);
      stops.splice(insertAt, 0, color);
      offsets.splice(insertAt, 0, percent);
      setActiveIndex(insertAt);
      onChange({ action: "add", index: insertAt, rebuildSwatches: true });
      onCommit({ action: "add", index: insertAt });
      return;
    }

    let index = thumb ? Number(thumb.dataset.gradientStop) : 0;
    if (!thumb) {
      const percent = getPercent(event.clientX);
      let closestDistance = Infinity;
      offsets.forEach((offset, candidate) => {
        const distance = Math.abs(offset - percent);
        if (distance < closestDistance) {
          closestDistance = distance;
          index = candidate;
        }
      });
    }
    event.preventDefault();
    setActiveIndex(index);
    onSelect?.({ index });
    const update = clientX => {
      offsets[index] = getPercent(clientX);
      onChange({ action: "position", index, rebuildSwatches: false });
    };
    beginDrag(bar, event.pointerId, update, () => onCommit({ action: "position", index }));
  });
}

function beginDrag(bar, pointerId, update, commit) {
  bar.setPointerCapture?.(pointerId);
  const onMove = event => update(event.clientX);
  const onEnd = () => {
    bar.removeEventListener("pointermove", onMove);
    bar.removeEventListener("pointerup", onEnd);
    bar.removeEventListener("pointercancel", onEnd);
    commit();
  };
  bar.addEventListener("pointermove", onMove);
  bar.addEventListener("pointerup", onEnd);
  bar.addEventListener("pointercancel", onEnd);
}
