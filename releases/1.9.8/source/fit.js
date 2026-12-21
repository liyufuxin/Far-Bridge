// All dimensions in mm. Fixed datums, rectangular opening, round locating pin.
function fit(x,y,j){
 if(![x,y,j].every(Number.isFinite)) throw Error('无效尺寸');
 const d=Math.hypot(x,y), hole=.2-d,port=1-Math.abs(j);
 return {d,hole,port,pass:Math.min(hole,port)>=-1e-9};
}
if(typeof module!=='undefined')module.exports=fit;
