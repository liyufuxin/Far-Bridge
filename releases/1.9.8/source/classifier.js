// Character unigram/bigram nearest-neighbour classifier. No external weights.
const corpus={
 tool:['螺丝刀外径','螺丝刀直径','起子外径','工具外径','工具直径','批头直径','刀杆直径','螺丝批外径','旋具直径','批头有多粗','螺丝刀粗细','刀杆粗','起子粗','螺丝刀的直径'],
 gap:['预留间隙','安全间隙','最小间隙','预留净距','最少留出','安全余量','预留距离','单边净空','至少留','最小侧隙','避让距离','要求间隙','保留间距','装配余量'],
 other:['螺钉头直径','元件直径','孔径','板厚','螺钉直径','螺丝直径','销径','元件高度','螺丝刀长度','螺丝刀半径','工具高度','工具长度','工具半径']
};
function features(s){
 const tokens=new Set(s);for(let i=1;i<s.length;i++)tokens.add(s.slice(i-1,i+1));return tokens;
}
const examples=Object.entries(corpus).flatMap(([label,list])=>list.map(s=>({label,s,f:features(s)})));
function classify(words){
 const f=features(words),scores={tool:0,gap:0,other:0};
 for(const e of examples){const overlap=[...e.f].filter(t=>f.has(t)).length;
  scores[e.label]=Math.max(scores[e.label],overlap/Math.sqrt(e.f.size*f.size));}
 const ranked=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
 if(!f.size||ranked[0][0]==='other'||ranked[0][1]<.53||ranked[0][1]-ranked[1][1]<.09)throw Error('尺寸含义不明确，请明确工具直径和所需间隙');
 return ranked[0][0];
}
if(typeof module!=='undefined')module.exports={classify};
