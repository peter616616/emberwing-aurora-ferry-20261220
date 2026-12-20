// Keyboard and mouse intent. Keys give direct pitch, bank, rudder and
// throttle; moving the mouse steers toward where it points (gentle near
// the middle, firm at the edges) and the wheel works the throttle. One
// -shot actions (drop, pause, flaps, mute, start) are queued as events.

export function createInput(canvas) {
  const keys = new Set();
  const events = [];
  let mouseX = 0; // -1..1 from screen centre
  let mouseY = 0;
  let mouseActive = false;
  let wheelThrottle = 0;

  const watched = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
  window.addEventListener("keydown", (event) => {
    if (watched.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === "Space") events.push("drop");
    if (event.code === "KeyP" || event.code === "Escape") events.push("pause");
    if (event.code === "KeyM") events.push("mute");
    if (event.code === "KeyG" || event.code === "KeyF") events.push("flaps");
    if (event.code === "KeyR") events.push("restart");
    if (event.code === "Enter") events.push("confirm");
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouseActive = true;
  });
  canvas.addEventListener("pointerdown", () => events.push("confirm"));
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    wheelThrottle += event.deltaY < 0 ? 0.09 : -0.09;
  }, { passive: false });

  function axis(positive, negative) {
    return (keys.has(positive) ? 1 : 0) - (keys.has(negative) ? 1 : 0);
  }
  function deadZone(v, zone = 0.14) {
    return Math.abs(v) < zone ? 0 : (v - Math.sign(v) * zone) / (1 - zone);
  }

  return {
    // Pilot intent for this frame, each axis -1..1.
    controls() {
      let pitch = axis("ArrowUp", "ArrowDown") + axis("KeyI", "KeyK");
      let roll = axis("ArrowRight", "ArrowLeft") + axis("KeyD", "KeyA");
      if (mouseActive && pitch === 0) pitch = -deadZone(mouseY) * 0.9;
      if (mouseActive && roll === 0) roll = deadZone(mouseX) * 1.05;
      const throttleKeys = axis("KeyW", "KeyS") + axis("ShiftLeft", "ControlLeft");
      const throttle = Math.max(-1, Math.min(1, throttleKeys + wheelThrottle * 4));
      wheelThrottle *= 0.55;
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        roll: Math.max(-1, Math.min(1, roll)),
        rudder: axis("KeyE", "KeyQ"),
        throttle,
        brake: keys.has("KeyB"),
      };
    },
    takeEvents() {
      return events.splice(0, events.length);
    },
  };
}
