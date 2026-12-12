export const garden:number[],camp:number[],arena:number[],dock:number[],gate:number[];
export function height(x:number,z:number):number;
export function walkY(x:number,z:number):number;
export function riverZ(x:number):number;
export function pathX(z:number):number;
export function inGrass(x:number,z:number):boolean;
export function boundary(x:number,z:number):number;
export function randomStream(seed:number):()=>number;