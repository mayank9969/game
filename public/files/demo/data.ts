import manifest from '../manifest.json'
import timings from '../animation-cues.json'

export const roster = manifest.creatures
export type Creature = typeof roster[number]
export const pilots = roster.filter(c => c.pilot)
export const byId = (id: string) => roster.find(c => c.id === id)!
export const fileRoot = document.documentElement.dataset.local ? '../' : './files/'
export const portrait = (id: string) => `${fileRoot}previews/portraits/${id}.png`
export const titleCase: Record<string, string> = {
  idle:'Idle',travel:'Travel',alert:'Alert',entrance:'Entrance',attack:'Attack',hit:'Hit',
  guard:'Guard',tired:'Tired',resistance:'Resistance',happy:'Happy',
}
export const elements = [
  ['Plant', 'Plant starter'], ['Water', 'Water starter'], ['Fire', 'Fire starter'],
  ['Stone', 'Armored predator'], ['Air', 'Sky ray'], ['Light', 'Woodland guardian'],
  ['Water', 'Wash raccoon'], ['Steam', 'Kettle bird'], ['Forest', 'Red panda'], ['Wind', 'Ribbon mane'],
]
export const loop = (key:string) => ['idle','travel','walk'].includes(key)
export const clipTime = (id:string,key:string) => byId(id).clips.find(c=>c.name===`${id}_${key}`)?.seconds ?? 1
export type Mode = 'inspect' | 'explore' | 'demos'
export const sequences = {
  encounter:['Encounter',timings.encounter.length],
  attack:['Attack',1.12],hit:['Hit reaction',.58],guard:['Guard',1.32],tired:['Tired',1.58],
  success:['Capture success',timings.capture.success.happyAndCard[1]],
  failure:['Capture failure',timings.capture.failure.restoreCamera[1]],
  send:['Send out',1.61],recall:['Recall',1.36],heal:['Heal / Level-up',1.65],
} as const
export type Cue = keyof typeof sequences
export type TrialState = {
  ready:boolean;mode:Mode;index:number;ally:string;wild:string;cue:Cue | '';deployed:boolean;
  animation:string;paused:boolean;compare:boolean;neutral:boolean;spin:boolean;sound:boolean;
  speed:number;caught:boolean;wildShown:boolean;zone:string;message:string;atGarden:boolean;
}
export const initial: TrialState = {
  ready:false, mode:'inspect', index:0, ally:'mosskip', wild:'cindlet', cue:'',
  deployed:true,animation:'idle',paused:false,compare:false,neutral:false,spin:false,sound:true,
  speed:1,caught:false,wildShown:true,zone:'Field Camp',message:'',atGarden:false,
}
export const clamp = (x:number,lo=0,hi=1) => Math.max(lo,Math.min(hi,x))
export const mix = (a:number,b:number,k:number) => a+(b-a)*k
export const ease = (x:number,a=0,b=1) => {const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
export const tau=Math.PI*2