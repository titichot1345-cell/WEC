const MAP={ArrowUp:'throttle',KeyW:'throttle',ArrowDown:'brake',KeyS:'brake',Space:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
export class Controls {
  constructor(root,actions) {
    this.keys=new Set(); this.held=new Map(); this.shift=0; this.actions=actions; this.lastPad=null;
    const hud = root.closest('#hud');
    const overlays = [...root.ownerDocument.querySelectorAll('.overlay')];
    // Pause can be toggled from its own panel, never through a nested dialog.
    const canDrive = (allowPause = false) => !document.hidden && !hud.hidden &&
      overlays.every(panel => panel.hidden || (allowPause && panel.id === 'pause-overlay'));
    this.onKey=(e)=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
      if(e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey)return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat && canDrive(true)) actions.pause?.();
        return;
      }
      if (!canDrive()) return;
      if(MAP[e.code]) e.preventDefault();
      if(e.repeat)return;
      if(MAP[e.code]) this.keys.add(e.code);
      if(e.code==='KeyQ')this.shift=-1;
      if(e.code==='KeyE')this.shift=1;
      if(e.code==='KeyC')actions.camera?.();
      if(e.code==='KeyR')actions.reset?.();
      if(e.code==='KeyB')actions.pit?.();
    };
    this.onUp=e=>this.keys.delete(e.code);
    this.clear=()=>{this.keys.clear();this.held.clear();this.shift=0;this.lastPad=null;root.querySelectorAll('.active').forEach(b=>b.classList.remove('active'));};
    window.addEventListener('keydown',this.onKey);window.addEventListener('keyup',this.onUp);window.addEventListener('blur',this.clear);
    window.addEventListener('gamepaddisconnected', event => {
      if (this.lastPad?.index === event.gamepad.index) this.lastPad = null;
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear()});
    root.querySelectorAll('[data-hold]').forEach(button=>{
      button.addEventListener('pointerdown',e=>{if(!canDrive())return;e.preventDefault();button.setPointerCapture(e.pointerId);this.held.set(e.pointerId,button.dataset.hold);button.classList.add('active');});
      const end=e=>{this.held.delete(e.pointerId);if(![...this.held.values()].includes(button.dataset.hold))button.classList.remove('active')};
      button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);button.addEventListener('lostpointercapture',end);
    });
    root.querySelectorAll('[data-shift]').forEach(button=>button.addEventListener('pointerdown',e=>{if(!canDrive())return;e.preventDefault();this.shift=Number(button.dataset.shift)}));
  }
  read(autoShift) {
    const held=new Set([...this.keys].map(k=>MAP[k]).filter(Boolean).concat([...this.held.values()]));
    let throttle=held.has('throttle')?1:0,brake=held.has('brake')?1:0,steer=Number(held.has('right'))-Number(held.has('left'));
    // An embedding page may deny gamepad access even when the API exists.
    let pads = [];
    if (!this.gamepadDenied) {
      try {
        pads = navigator.getGamepads?.() || [];
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
        this.gamepadDenied = true;
      }
    }
    const gp=[...pads].find(p=>p?.connected);
    if (gp) {
      const axis = gp.axes[0] ?? 0;
      if (Math.abs(axis) > .14) steer = axis;
      throttle = Math.max(throttle, gp.buttons[7]?.value || 0);
      brake = Math.max(brake, gp.buttons[6]?.value || 0);

      // Continuous inputs work immediately. Only a new press on the same
      // controller may shift gear or toggle a menu after a device change.
      const previous = this.lastPad;
      const down = gp.buttons.map(b => b.pressed);
      this.lastPad = { index: gp.index, id: gp.id, down };
      if (previous && previous.index === gp.index && previous.id === gp.id) {
        if (down[4] && !previous.down[4]) this.shift = -1;
        if (down[5] && !previous.down[5]) this.shift = 1;
        if (down[9] && !previous.down[9]) {
          this.actions.pause?.();
          // Pausing the race calls clear() synchronously. Discard the whole
          // sampled frame, including buttons and axes read before that reset.
          if (!this.lastPad) return { throttle: 0, brake: 0, steer: 0, shift: 0, autoShift };
        }
        if (down[3] && !previous.down[3]) this.actions.camera?.();
      }
    } else {
      this.lastPad = null;
    }
    const shift=this.shift;this.shift=0;
    // Solver heading increases toward driver-left (+X when facing +Z).
    // Devices report right-positive; convert once, leaving AI/pit commands unchanged.
    return {throttle,brake,steer:steer===0?0:-steer,shift,autoShift};
  }
}
