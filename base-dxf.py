from pathlib import Path
import ezdxf,io,json
here=Path(__file__).resolve().parent
D=ezdxf.new('R2010',units=4)
D.header['$MEASUREMENT']=1
D.header['$PDMODE']=3
D.header['$PDSIZE']=1
for name,c in dict(CAVITY=30,DATUM=1,PIN=5,RIB=3,ROOT=1,SEAT=5,STOP=6,STOP2=4,RULE=7,NOTE=8,OUTER=8).items():D.layers.add('FB_'+name,color=c)
D.set_modelspace_vport(height=105, center=(74,31))
m=D.modelspace();l=m.add_line((0,0),(1,1));owner=l.dxf.owner;h=l.dxf.handle
f=io.StringIO();D.write(f);lines=f.getvalue().splitlines();start=lines.index('ENTITIES')+1;end=lines.index('ENDSEC',start)-1
assert lines[start+1]=='LINE' and lines[end].strip()=='0'
lines[start:end]=['__FB_ENTITIES__'];lines[lines.index('$HANDSEED')+2]='100000'
(here/'dxf-base.js').write_text('const fbDxfBase='+json.dumps({'head':'\n'.join(lines[:start]),'tail':'\n'.join(lines[start+1:]),'owner':owner},separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=fbDxfBase;\n',encoding='utf8')
