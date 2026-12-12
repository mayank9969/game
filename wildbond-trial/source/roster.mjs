export const roster=[
  ['mosskip','Mosskip','Plant','Seedpod','2.5 studs total',true],
  ['pebblip','Pebblip','Water','Tidepool','2.5 studs total',false],
  ['cindlet','Cindlet','Fire','Bellows','2.5 studs total',true],
  ['cragjaw','Cragjaw','Stone','Armored predator','4 studs shoulder',false],
  ['riftwing','Riftwing','Air','Sky ray','7 studs span',true],
  ['lumenhart','Lumenhart','Light','Woodland guardian','5.5 studs total',false],
  ['rinsecoon','Rinsecoon','Water','Wash raccoon','2.5 studs total',false],
  ['kettlecrow','Kettlecrow','Steam','Kettle bird','3 studs total',false],
  ['red_panda','Red Panda','Forest','Red panda','2 studs shoulder',false],
  ['roninlynx','Roninlynx','Wind','Ribbon mane','3 studs shoulder',false]
].map(([id,name,type,species,target,pilot],i)=>({id,number:i+1,name,type,species,target,pilot}));