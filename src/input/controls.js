const MAP={ArrowUp:'throttle',KeyW:'throttle',ArrowDown:'brake',KeyS:'brake',Space:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
export class Controls {
  constructor(root,actions) {
    this.keys=new Set(); this.held=new Map(); this.shift=0; this.actions=actions; this.lastButtons=[];
    this.onKey=(e)=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
      if(MAP[e.code]) {e.preventDefault(); this.keys.add(e.code)}
      if(e.repeat)return;
      if(e.code==='KeyQ')this.shift=-1;
      if(e.code==='KeyE')this.shift=1;
      if(e.code==='KeyC')actions.camera?.();
      if(e.code==='Escape'||e.code==='KeyP')actions.pause?.();
      if(e.code==='KeyR')actions.reset?.();
      if(e.code==='KeyB')actions.pit?.();
    };
    this.onUp=e=>this.keys.delete(e.code);
    this.clear=()=>{this.keys.clear();this.held.clear();this.shift=0;root.querySelectorAll('.active').forEach(b=>b.classList.remove('active'));};
    window.addEventListener('keydown',this.onKey);window.addEventListener('keyup',this.onUp);window.addEventListener('blur',this.clear);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear()});
    root.querySelectorAll('[data-hold]').forEach(button=>{
      button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);this.held.set(e.pointerId,button.dataset.hold);button.classList.add('active');});
      const end=e=>{this.held.delete(e.pointerId);if(![...this.held.values()].includes(button.dataset.hold))button.classList.remove('active')};
      button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);button.addEventListener('lostpointercapture',end);
    });
    root.querySelectorAll('[data-shift]').forEach(button=>button.addEventListener('pointerdown',e=>{e.preventDefault();this.shift=Number(button.dataset.shift)}));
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
    if(gp){const axis=gp.axes[0]??0;if(Math.abs(axis)>.14)steer=axis;throttle=Math.max(throttle,gp.buttons[7]?.value||0);brake=Math.max(brake,gp.buttons[6]?.value||0);
      const down=gp.buttons.map(b=>b.pressed);if(down[4]&&!this.lastButtons[4])this.shift=-1;if(down[5]&&!this.lastButtons[5])this.shift=1;if(down[9]&&!this.lastButtons[9])this.actions.pause?.();if(down[3]&&!this.lastButtons[3])this.actions.camera?.();this.lastButtons=down;
    } else this.lastButtons=[];
    const shift=this.shift;this.shift=0;
    // Solver heading increases toward driver-left (+X when facing +Z).
    // Devices report right-positive; convert once, leaving AI/pit commands unchanged.
    return {throttle,brake,steer:steer===0?0:-steer,shift,autoShift};
  }
}
