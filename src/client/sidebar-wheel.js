/**
 * Keep the mouse wheel inside this plugin's sidebar surfaces (the member cover and the compact
 * sidebar entry).
 *
 * The shell's sidebar installs a non-passive wheel handoff on its own scroll viewport: unless the
 * event starts inside its section scroller it cancels the event and scrolls the outer sidebar
 * instead. This panel is fixed over the sidebar, so that made the wheel scroll an invisible outer
 * scrollbar while the member/notice lists stayed put. Capture the wheel first: over one of our
 * scrollable lists let the browser scroll that list natively (stopping the shell's handoff), and
 * anywhere else in the panel swallow it so nothing behind the panel scrolls.
 */
const PANEL_SELECTOR = '.dsc-member-panel, .dsc-side';
const LIST_SELECTOR = '.dsc-mp-list, .dsc-mp-notices, .dsc-side-body';

export const installSidebarWheel = () => {
  const onWheel = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const panel = target.closest(PANEL_SELECTOR);
    if (panel === null) return;
    const list = target.closest(LIST_SELECTOR);
    event.stopPropagation();
    if (list !== null) {
      // Native scrolling of this list (overscroll-behavior: contain keeps it from chaining out).
      return;
    }
    // No list under the pointer: the wheel must not move the sidebar behind the fixed panel.
    event.preventDefault();
  };
  document.addEventListener('wheel', onWheel, { passive: false, capture: true });
  return () => document.removeEventListener('wheel', onWheel, true);
};
