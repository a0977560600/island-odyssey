// 手機觸控虛擬搖桿：回傳 {x, y, magnitude}，magnitude>0.82 視為跑步
export function createJoystick(el, stick) {
  const state = { x: 0, y: 0, magnitude: 0, active: false };
  let pointerId = null;
  const R = 44;
  function update(e) {
    const rect = el.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = dx / len * R; dy = dy / len * R; }
    stick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    state.x = dx / R; state.y = dy / R;
    state.magnitude = Math.min(1, len / R);
  }
  function reset() {
    pointerId = null; state.x = state.y = state.magnitude = 0; state.active = false;
    stick.style.transform = 'translate(-50%,-50%)';
  }
  el.addEventListener('pointerdown', e => { pointerId = e.pointerId; state.active = true; try { el.setPointerCapture(e.pointerId); } catch { /* 部分裝置不支援時忽略 */ } update(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === pointerId) update(e); });
  el.addEventListener('pointerup', reset);
  el.addEventListener('pointercancel', reset);
  return state;
}
