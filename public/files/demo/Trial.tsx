import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  Archive, ArrowLeft, ArrowRight, Box, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Clapperboard, Compass, Download, Droplets, Expand, FileText, Flame, Flower2, FolderDown,
  Footprints, Hand, Heart, Leaf, Map, MapPin, Minus, Moon, Mountain, Mouse, Move3D, Orbit, Pause,
  PersonStanding, Play, Plus, RefreshCcw, RotateCcw, Scan, Shield, SkipForward, Sparkles, Sun,
  Volume2, VolumeX, Waves, Wind, X, Zap, type LucideIcon,
} from 'lucide-react'
import { Engine } from './engine'
import { byId, fileRoot, initial, pilots, portrait, roster, sequences, titleCase, type Creature, type Cue, type Mode, type TrialState } from './data'
import { Brand, CapsuleIcon } from './icons'

const modes: [Mode,string,LucideIcon][]=[['inspect','Inspect',Box],['explore','Explore',Map],['demos','Demos',Clapperboard]]
const icons=[Leaf,Droplets,Flame,Mountain,Wind,Sparkles,Waves,Wind,Flower2,Wind]
const colors=['#248b50','#148d99','#d7572e','#4f5993','#814baf','#467f91','#228e85','#bd7518','#b85c2e','#345d8a']
const actions:[Cue,string,LucideIcon][]=[['encounter','Encounter',Footprints],['attack','Attack',Zap],['hit','Hit',Sparkles],['guard','Guard',Shield],['tired','Tired',Moon]]
const places:[string,number,number][]=[['Arrival Dock',0,86],['Field Camp',0,33],['Inspection Garden',-13,22],['Stream & Bridge',0,13],['Tall Grass',0,-12],['Battle Clearing',0,-39],['Woodland Gate',0,-65]]
const keyName=(n:number)=>String(n+1).padStart(3,'0')
const tooltip=(label:string)=>({'aria-label':label,'data-tip':label})
type UI={s:TrialState,e:Engine,open:string,toggle:(name:string)=>void}

function Round({label,children,active,click,cls=''}:{label:string;children:ReactNode;active?:boolean;click:()=>void;cls?:string}){
  return <button type="button" className={`disc ${active?'on':''} ${cls}`} {...tooltip(label)} aria-pressed={active} onClick={click}>{children}</button>
}

function MotionPicker({s,e,open,toggle}:UI){
  const model=roster[s.index]
  return <div className="motion picker" data-picker>
    <div className="motion-bar">
      <button className="play-control" aria-label={s.paused?'Resume animation':'Pause animation'} onClick={()=>e.pause()}>
        {s.paused?<Play fill="currentColor" size={18}/>:<Pause fill="currentColor" size={18}/>}
      </button>
      <button className="motion-select" aria-label={`Select animation: ${titleCase[s.animation]}`} aria-expanded={open==='motion'} onClick={()=>toggle('motion')}>
        <span className="min-w-0 truncate">{titleCase[s.animation]}</span><ChevronDown className="chev" size={20}/>
      </button>
    </div>
    {open==='motion'&&<div className="pop motion-pop">
      <div className="pop-heading">Animation clips<button aria-label="Close animations" onClick={()=>toggle('')}><X size={18}/></button></div>
      <div className="clip-grid">{model.clips.map(c=>{
        const key=c.name.slice(model.id.length+1)
        return <button className={s.animation===key?'chosen':''} key={key} aria-label={`Play ${titleCase[key]}`} onClick={()=>{e.animation(key);toggle('')}}>
          <span>{titleCase[key]}</span><small>{Number(c.seconds.toFixed(2))}s {c.loop?'loop':''}</small>
        </button>
      })}</div>
      <div className="speed">Speed{[.5,1,1.5].map(n=><button key={n} className={s.speed===n?'chosen':''} onClick={()=>e.patch({speed:n})}>{n}x</button>)}</div>
    </div>}
  </div>
}

function Views({e,s,open,toggle}:UI){
  return <aside className="view-tools" aria-label="Model tools" data-picker>
    <div className="picker">
      <Round label="Camera views" click={()=>toggle('view')} active={open==='view'||s.spin}><Orbit/></Round>
      {open==='view'&&<div className="pop view-pop">
        <div className="pop-heading">Camera<button aria-label="Close camera" onClick={()=>toggle('')}><X size={18}/></button></div>
        {['Front','Side','Back'].map((v,i)=><button className="option" key={v} onClick={()=>{e.view(-Math.PI*i/2);toggle('')}}>{v}<kbd>{i+1}</kbd></button>)}
        <button className="option" aria-pressed={s.spin} onClick={()=>{e.toggle('spin');toggle('')}}>Auto-rotate{s.spin?<Check size={16}/>:<RefreshCcw size={16}/>}</button>
        <div className="speed">Zoom<button aria-label="Zoom out" onClick={()=>e.dolly(.19)}><Minus size={17}/></button><button aria-label="Zoom in" onClick={()=>e.dolly(-.19)}><Plus size={17}/></button></div>
      </div>}
    </div>
    <Round label="Avatar scale" click={()=>e.toggle('compare')} active={s.compare}><PersonStanding/></Round>
    <Round label="Neutral lighting" click={()=>e.toggle('neutral')} active={s.neutral}><Sun/></Round>
    <Round label="Reset view" click={()=>{toggle('');e.reset()}}><RotateCcw/></Round>
  </aside>
}

function Inspect(ui:UI){
  const {s,e}=ui
  const item=roster[s.index],ElementIcon=icons[s.index]
  const tray=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const shelf=tray.current,btn=shelf?.children[s.index] as HTMLElement
    if(shelf&&btn&&shelf.scrollWidth>shelf.clientWidth){
      shelf.scrollTo({left:btn.offsetLeft-shelf.clientWidth*.5+btn.clientWidth*.5,behavior:'smooth'})
    }
  },[s.index])
  return <>
    <article className={`species ${item.pilot?'':'pending'}`} key={item.id} aria-live="polite">
      <div className="meta-line"><span className="element" style={{backgroundColor:colors[s.index]}}><ElementIcon size={17}/>{item.type}</span><span className="number">#{keyName(s.index)}</span></div>
      <h1 className={item.name.length>9?'long':''}>{item.name}</h1>
      {item.pilot?<div className="pilot-status"><span/>Animated pilot</div>:<div className="static-status">Model review <span>&#8212; animation pending</span></div>}
      {item.pilot&&<MotionPicker {...ui}/>}
    </article>
    <Views {...ui}/>
    {s.compare&&<div className="size-note"><PersonStanding size={17}/>Avatar: 5 studs <span/> {item.name}: {item.dimensions[1].toFixed(2)} studs</div>}
    <div className="inspect-footer">
      <div className="roster" aria-label="Select creature">
        <Round label="Previous creature" click={()=>e.select(s.index-1)} cls="arrow"><ChevronLeft/></Round>
        <div className="tray" ref={tray}>
          {roster.map((c,i)=><button aria-label={c.name} key={c.id} className="portrait" aria-pressed={s.index===i} style={{'--rank':i} as CSSProperties} onClick={()=>e.select(i)}>
            <span className="frame"><img draggable={false} alt="" src={portrait(c.id)}/></span>
            <span className="pet-tip">{c.name}</span>
          </button>)}
        </div>
        <Round label="Next creature" click={()=>e.select(s.index+1)} cls="arrow"><ChevronRight/></Round>
      </div>
      <div className="hints desktop-hints"><span><Move3D/>Drag to orbit</span><i/><span><Mouse/>Scroll to zoom</span><i/><span><b><ArrowLeft/><ArrowRight/></b>Switch creature</span></div>
      <div className="hints touch-hints"><span><Hand/>Drag to orbit</span><i/><span>Pinch to zoom</span></div>
    </div>
  </>
}

function Buddy({s,e,open,toggle,wild=false}: UI&{wild?:boolean}){
  const id=wild?s.wild:s.ally,pet=byId(id),label=wild?'Wild pilot':'Companion',key=wild?'wild':'buddy'
  return <div className={`picker buddy ${wild?'wild':''}`} data-picker>
    <button className="buddy-button" aria-label={`Select ${label.toLowerCase()}: ${pet.name}`} aria-expanded={open===key} onClick={()=>toggle(key)}>
      <img className="pet" alt="" src={portrait(pet.id)}/><span><small>{label}</small>{pet.name}</span><ChevronDown size={18}/>
    </button>
    {open===key&&<div className="pop buddy-pop"><div className="pop-heading">{wild?'Wild pilot':'Pilot companion'}</div>{pilots.map(c=><button className={`option ${c.id===id?'chosen':''}`} key={c.id} onClick={()=>{e.pilot(c.id,wild);toggle('')}}><img src={portrait(c.id)} alt=""/>{c.name}{id===c.id&&<Check size={15}/>}</button>)}</div>}
  </div>
}

function Joystick({e}:{e:Engine}){
  const knob=useRef<HTMLSpanElement>(null)
  const move=(ev:ReactPointerEvent<HTMLDivElement>)=>{
    if(!ev.currentTarget.hasPointerCapture(ev.pointerId))return
    const {left,top,width}=ev.currentTarget.getBoundingClientRect()
    const x=ev.clientX-(left+width/2),z=ev.clientY-(top+width/2)
    const norm=Math.max(width*.264,Math.hypot(x,z))
    e.walk.stick.set(x/norm,z/norm)
    knob.current!.style.transform=`translate(${x*width*.27/norm}px,${z*width*.27/norm}px)`
  }
  const end=()=>{e.walk.stick.set(0,0);knob.current!.style.transform=''}
  return <div className="joystick" aria-label="Movement joystick" onPointerDown={ev=>{ev.currentTarget.setPointerCapture(ev.pointerId);move(ev)}} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><span ref={knob}/></div>
}

function Explore(ui:UI){
  const {s,e,toggle,open}=ui
  return <>
    <div className="explore-location picker" data-picker>
      <button className="zone" onClick={()=>toggle('zone')}><MapPin size={17}/>{s.zone}<ChevronDown size={15}/></button>
      {open==='zone'&&<div className="pop location-pop"><div className="pop-heading">Jump to location</div>
        {places.map(([name,x,z])=><button className="option" key={name} onClick={()=>{e.travelTo(x,z);toggle('')}}>{name}{name===s.zone&&<Check size={17}/>}</button>)}
      </div>}
    </div>
    {s.atGarden&&<button className="garden-link cmd" onClick={()=>e.mode('inspect')}><Scan size={18}/>Inspect creatures <kbd>E</kbd></button>}
    {!s.cue&&<>
      <Joystick e={e}/>
      <div className="explore-controls">
        <Buddy {...ui}/>
        <button className="cmd" onClick={()=>e.play(s.deployed?'recall':'send')}><CapsuleIcon/>{s.deployed?'Recall':'Send out'}</button>
        <button className="cmd green" onClick={()=>e.play('encounter')}><Footprints/>Encounter</button>
      </div>
      <div className="hints explore-hints"><span><b>W A S D</b> Move</span><i/><span><b>Shift</b> Run</span><i/><span><Mouse/>Drag to look</span><i/><span>Enter tall grass to encounter</span></div>
    </>}
  </>
}

function Demo(ui:UI){
  const {s,e}=ui
  const target=byId(s.wild)
  if(s.caught)return <div className="catch-card">
    <img src={portrait(s.wild)} alt=""/><div><small>Field Capsule</small><h2>{target.name} caught!</h2></div>
    {!s.cue&&<button className="cmd green" onClick={()=>e.play('success')}>Replay <RotateCcw size={17}/></button>}
  </div>
  return <>
    {!s.cue?<div className="pair"><Buddy {...ui}/><span className="vs">vs</span><Buddy {...ui} wild/></div>:
      <div className="pair"><strong>{byId(s.ally).name}</strong><span className="vs">vs</span><strong>{s.wildShown?target.name:'?'}</strong></div>}
    {!s.cue&&<div className="demo-controls">
      <div className="line battle-line">{actions.map(([k,label,Icon])=><button key={k} className="cmd" disabled={k!=='encounter'&&!s.deployed} onClick={()=>e.play(k)}><Icon/>{label}</button>)}</div>
      <div className="line capture-line">
        <button className="cmd green" disabled={!s.deployed} onClick={()=>e.play('success')}><CapsuleIcon/>Capture success</button>
        <button className="cmd" disabled={!s.deployed} onClick={()=>e.play('failure')}><CapsuleIcon/>Capture failure</button>
        <button className="cmd" onClick={()=>e.play('send')}><Sparkles/>Send out</button>
        <button className="cmd" disabled={!s.deployed} onClick={()=>e.play('recall')}><RotateCcw/>Recall</button>
        <button className="cmd" disabled={!s.deployed} onClick={()=>e.play('heal')}><Heart/>Heal / Level-up</button>
      </div>
    </div>}
  </>
}

function FileLink({file,children}:{file:string;children:ReactNode}){
  return <a className="file-link" href={fileRoot+file} download={file.split('/').at(-1)}>{children}<Download size={16}/></a>
}

function Files({item}:{item:Creature}){
  return <>
    <div className="sheet-pet"><img src={portrait(item.id)} alt=""/><div><h3>{item.name}</h3><p>{item.triangleCount.toLocaleString()} triangles · {item.rig.boneCount?`${item.rig.boneCount} joints`:'Static mesh'}</p><p>{item.dimensions.map(x=>x.toFixed(2)).join(' x ')} studs</p></div></div>
    <div className="files"><FileLink file={item.export}>Model .glb</FileLink><FileLink file={item.source}>Source .blend</FileLink></div>
    {!!item.clips.length&&<details><summary>Single-clip exports ({item.clips.length})</summary><div className="files">{item.clips.map(c=><FileLink file={c.studioTrack} key={c.name}>{titleCase[c.name.slice(item.id.length+1)]} .glb</FileLink>)}</div></details>}
    <h4>Sunmeadow</h4>
    <div className="files"><FileLink file="exports/environment/sunmeadow.glb">Island .glb</FileLink><FileLink file="source/environment/sunmeadow.blend">Island .blend</FileLink><FileLink file="exports/environment/field_capsule.glb">Field Capsule</FileLink><FileLink file="exports/environment/scale_figure.glb">Scale figure</FileLink></div>
    <h4>Trial handoff</h4>
    <div className="files"><FileLink file="README.md">Readme</FileLink><FileLink file="STATUS.md">Status</FileLink><FileLink file="manifest.json">Manifest</FileLink><FileLink file="animation-cues.json">Cue sheet</FileLink></div>
    {!document.documentElement.dataset.local&&<a className="all-files cmd green" href="./wildbond-trial.zip" download="wildbond-trial.zip"><Archive/>Download full trial</a>}
    <p className="disclaimer">Local 3D review only. Roblox Studio import, scale and playback have not been verified.</p>
  </>
}

function Sheet({files,item,close,change}:{files:boolean;item:Creature;close:()=>void;change:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[])
  return <dialog className="sheet" ref={ref} onCancel={close} aria-label={files?'Trial files':'Trial controls'} onClick={ev=>{if(ev.target===ref.current)close()}}>
    <div className="sheet-inner">
      <div className="sheet-head"><h2>{files?'Trial files':'Trial controls'}</h2><button aria-label="Close" onClick={close}><X/></button></div>
      {files?<Files item={item}/>:<>
        <p>Wildbond Island is a local asset and animation trial. Explore Sunmeadow with Mosskip, Cindlet or Riftwing.</p>
        <h3><Box/>Inspect</h3><p>Drag to orbit. Scroll or pinch to zoom. Use the arrow keys to switch models. Keys 1, 2 and 3 show the front, side and back. The right toolbar has camera, scale, lighting and reset controls.</p>
        <h3><Compass/>Explore</h3><p>Move with WASD, arrow keys or the touch stick. Hold Shift to run. Follow the path over the bridge to the tall grass. Select the location pin to jump to any stop.</p>
        <h3><Clapperboard/>Demos</h3><p>Choose two pilots to stage a battle. Replay attacks, capsule tests and recovery. Skip ends a sequence. Use R to reset at any time.</p>
        <button className="cmd green all-files" onClick={change}><FileText/>View trial files</button>
        <button className="full-button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen?.().catch(()=>{})}}><Expand size={17}/>Toggle fullscreen</button>
      </>}
    </div>
  </dialog>
}

export default function Trial(){
  const viewport=useRef<HTMLCanvasElement>(null),engine=useRef<Engine|null>(null)
  const [s,set]=useState(initial),[open,show]=useState(''),[error,fail]=useState('')
  const toggle=(name:string)=>show(prev=>prev===name?'':name)
  useEffect(()=>{
    const boot=requestAnimationFrame(()=>{
      try{
        const e=new Engine(viewport.current!,set,fail);engine.current=e
        if(location.search.includes('qa=1'))Object.assign(window,{trial:e})
      }catch(err){fail(err instanceof Error?err.message:String(err))}
    })
    const outside=(ev:PointerEvent)=>{
      if(!(ev.target as Element).closest('[data-picker],dialog'))show('')
      if(ev.isTrusted)engine.current?.sounds.awaken()
    }
    const escape=(ev:KeyboardEvent)=>{if(ev.key==='Escape')show('')}
    window.addEventListener('pointerdown',outside);window.addEventListener('keydown',escape)
    return()=>{cancelAnimationFrame(boot);engine.current?.dispose();window.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',escape)}
  },[])
  useEffect(()=>{show('')},[s.index,s.mode,s.cue])
  const e=engine.current,inspect=s.mode==='inspect'
  const ui={s,e:e!,open,toggle}
  return <main className={`trial ${s.mode} ${s.ready?'loaded':''} ${s.neutral&&inspect?'neutral':''}`}>
    <canvas ref={viewport} className="viewport" aria-label="Interactive 3D Wildbond Island trial" />
    <div className="vignette"/>
    {!s.ready&&!error&&<div className="loading"><Leaf/>Opening Sunmeadow</div>}
    {error&&<section className="fallback"><h1>Could not open the 3D scene</h1><p>{error}</p><p>Use a browser with WebGL 2 and open the trial over a local HTTP server.</p><button className="cmd" onClick={()=>location.reload()}>Retry</button></section>}
    <header className="topbar">
      <Brand/>
      <nav aria-label="Trial mode">{modes.map(([mode,label,Icon])=><button type="button" disabled={!!s.cue||!s.ready} key={mode} onClick={()=>{if(mode!==s.mode)e?.mode(mode);show('')}} aria-pressed={s.mode===mode}>
        <Icon/>{label}
      </button>)}</nav>
      <div className="actions">
        <Round label={s.sound?'Mute sound':'Enable sound'} click={()=>e?.toggle('sound')}>{s.sound?<Volume2/>:<VolumeX/>}</Round>
        <Round label="Trial files" click={()=>toggle('files')}><FolderDown/></Round>
        <Round label="Help" click={()=>toggle('help')}><CircleHelp/></Round>
      </div>
    </header>
    {s.ready&&e&&<>
      {inspect?<Inspect {...ui}/>:s.mode==='explore'?<Explore {...ui}/>:<Demo {...ui}/>}
      {!inspect&&<button className="reset-demo cmd" aria-label="Reset demo" onClick={()=>e.reset()}><RotateCcw/> <span>Reset demo</span></button>}
      {s.cue&&(!s.caught||s.cue==='success')&&<div className={`progress ${s.caught?'caught':''}`}>
        {!s.caught&&<span key={s.cue} style={{'--seconds':sequences[s.cue][1]+'s'} as CSSProperties}>{s.cue==='heal'?'Level up!':s.cue==='success'||s.cue==='failure'?'Capturing...':sequences[s.cue][0]}</span>}
        <button className="cmd skip" onClick={()=>e.skip()}>Skip <SkipForward size={17}/></button>
      </div>}
      {s.message&&<div role="status" className="toast">{s.message}</div>}
    </>}
    {(open==='files'||open==='help')&&<Sheet files={open==='files'} change={()=>show('files')} close={()=>show('')} item={inspect?roster[s.index]:byId(s.ally)}/>}
  </main>
}