"""Contact print for internal visual checks; use with source/stills.mjs."""
from PIL import Image, ImageDraw
from pathlib import Path
from math import ceil
import sys
folder=Path(__file__).resolve().parents[1]/'.tools'
cols=int(sys.argv[1]);w=int(sys.argv[2]);h=round(w*5/8)
rows=sys.argv[3:]
sheet=Image.new('RGB',(cols*w,ceil(len(rows)/cols)*(h+17)),'#253946')
draw=ImageDraw.Draw(sheet)
for i,path in enumerate(rows):
    x=i%cols*w;y=i//cols*(h+17)
    p=path if path.startswith('screen-') else 'still-'+path.replace(':','_')
    img=Image.open(folder/(p+'.jpg'))
    img.thumbnail((w,h))
    sheet.paste(img,(x,y+17))
    draw.text((x+8,y+3),path,fill='white')
sheet.save(folder/'contact.jpg',quality=91)