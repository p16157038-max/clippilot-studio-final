/** Live, bounded secondary motion. Separate from deterministic authored animation. */
export interface AvatarLivePose {
  rootX:number; rootY:number; rootZ:number; yaw:number; tilt:number;
  headYaw:number; headNod:number; scarf:number; scarfYaw:number; slate:number; slatePitch:number;
  leftFootX:number; rightFootX:number; leftFootY:number; rightFootY:number;
  leftFootPitch:number; rightFootPitch:number; leftArm:number; rightArm:number; iris:number;
}
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,Number.isFinite(n)?n:0));
const smooth=(n:number)=>{const p=clamp(n,0,1);return p*p*(3-2*p);};
export function createAvatarDynamics(){
  let x=0,vx=0,y=0,vy=0,target=0,attention=0,distance=0,gait=0,scarf=0,scarfV=0,tilt=0,slate=0;
  let result:AvatarLivePose=neutral();
  function neutral():AvatarLivePose{return {rootX:0,rootY:0,rootZ:0,yaw:0,tilt:0,headYaw:0,headNod:0,scarf:0,scarfYaw:0,slate:0,slatePitch:0,leftFootX:0,rightFootX:0,leftFootY:0,rightFootY:0,leftFootPitch:0,rightFootPitch:0,leftArm:0,rightArm:0,iris:0};}
  function foot(phase:number,direction:number){
    const p=((phase%1)+1)%1;
    if(p<.6)return {x:(.5-p/.6)*.204*direction,y:0,pitch:0};
    const u=(p-.6)/.4;
    return {x:(-.5+smooth(u))*.204*direction,y:Math.sin(Math.PI*u)*.14,pitch:Math.sin(Math.PI*u*2)*.13};
  }
  return {
    setTarget(nx:number,ny=0){target=clamp(nx,-1,1)*.74;attention=clamp(ny,-1,1);},
    impulse(nx=0,ny=.5){vx=clamp(vx+clamp(nx,-1,1)*.55,-1.3,1.3);vy=clamp(vy+clamp(ny,-1,1)*.7,-.8,.8);scarfV=clamp(scarfV+.55,-1.5,1.5);},
    reset(){x=vx=y=vy=target=attention=distance=gait=scarf=scarfV=tilt=slate=0;result=neutral();},
    tick(delta:number):AvatarLivePose{
      const dt=clamp(delta,0,.12),steps=Math.max(1,Math.ceil(dt/(1/120))),h=dt/steps;
      for(let i=0;i<steps;i++){
        const oldV=vx;
        vx+=(36*(target-x)-12*vx)*h;x=clamp(x+vx*h,-.85,.85);
        vy+=(-85*y-15*vy)*h;y=clamp(y+vy*h,-.08,.13);
        const acceleration=(vx-oldV)/Math.max(h,.0001);
        scarfV+=(-42*scarf-8*scarfV-acceleration*.07)*h;scarf=clamp(scarf+scarfV*h,-.22,.22);
        distance+=Math.abs(vx)*h;
        gait+=(clamp(Math.abs(vx)*2,0,1)-gait)*(1-Math.exp(-h*12));
        tilt+=(-clamp(vx*.10,-.12,.12)-tilt)*(1-Math.exp(-h*9));
        slate+=(-scarf*.33-slate)*(1-Math.exp(-h*5));
      }
      if(Math.abs(target-x)<.0001&&Math.abs(vx)<.001){x=target;vx=0;}
      const direction=vx<0?-1:1, phase=distance/.34;
      const left=foot(phase,direction),right=foot(phase+.5,direction);
      result={rootX:x,rootY:y+Math.sin(phase*Math.PI*4)**2*.012*gait,rootZ:Math.abs(vx)*.018,
        yaw:clamp(vx*.24,-.20,.20),tilt,headYaw:clamp((target-x)*.16,-.12,.12),headNod:attention*.05-y*.17,
        scarf,scarfYaw:clamp(-vx*.1,-.12,.12),slate,slatePitch:slate*.6,
        leftFootX:left.x*gait,rightFootX:right.x*gait,leftFootY:left.y*gait,rightFootY:right.y*gait,
        leftFootPitch:left.pitch*gait,rightFootPitch:right.pitch*gait,
        leftArm:-Math.sin(phase*Math.PI*2)*.13*gait,rightArm:-Math.sin(phase*Math.PI*2)*.13*gait,iris:clamp(Math.abs(vx)*.04,-.06,.06)};
      return {...result};
    },
    snapshot(){return {x,velocity:vx,target,vertical:y,gait,pose:{...result}};}
  };
}
