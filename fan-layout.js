// FB-02C. Millimetres, positive Y upwards. One net name per uninterrupted conductor.
'use strict';
const outline=[[3,0],[57,0],[60,3],[60,15],[57,18],[54,18],[53,19],[53,26],[54,27],[57,27],[60,30],[60,37],[57,40],[3,40],[0,37],[0,3]];
const holes=[[5,5],[55,5],[55,35],[5,35]],pads=[],traces=[],vias=[],labels=[],silk=[],bodies=[];
const V='VBUS5',G='GND',S='SENSE',T='SET',O='CTRL',F='FAN-',A='LED_A';
const pad=(id,x,y,net,w=1.1,h=1.4)=>pads.push({id,x,y,net,w,h});
const via=(net,x,y)=>vias.push({net,x,y,w:.85,d:.4});
const body=(id,x,y,kind,w,h,z,mark='')=>bodies.push({id,x,y,kind,w,h,z,mark});
const wire=(net,layer,w,...xy)=>traces.push({net,layer,w,xy});
const top=(net,...xy)=>wire(net,1,.27,...xy),wide=(net,...xy)=>wire(net,1,.53,...xy),back=(net,...xy)=>wire(net,2,.58,...xy);
const label=(x,y,text,h=1)=>labels.push({x,y,text,h});
function passive(id,x,y,n1,n2,mark,kind='R',ends=['1','2']){
 body(id,x,y,kind,2,1.25,.7,mark);pad(id+'.'+ends[0],x-1,y,n1);pad(id+'.'+ends[1],x+1,y,n2);
}
// J1, GCT USB4135-GF-A. Only 5 V, independent CC resistors.
body('J1',30,2.66,'J',8.94,6.48,3.25);
for(const [pin,x,net,w] of [['B12',27.25,G,.8],['B9',28.48,V,.76],['A5',29.5,'CC1',.7],['B5',30.5,'CC2',.7],['A9',31.52,V,.76],['A12',32.75,G,.8]])pad('J1.'+pin,x,5.905,net,w,1.2);
for(const [x,i] of [[24.875,1],[35.125,3]]){
 pad('J1.S'+i,x,5.85,G,1.8,1.35);pad('J1.S'+(i+1),x,2.27,G,1.8,1.5);wide(G,x,2.27,x,5.85,x,10,x,12);
}
passive('R2',25.875,10,G,'CC1','512');passive('R3',34.125,10,'CC2',G,'512');
top('CC1',29.5,5.905,29.5,7.375,26.875,10);top('CC2',30.5,5.905,30.5,7.375,33.125,10);
wide(G,27.25,5.905,24.875,5.85);wide(G,32.75,5.905,35.125,5.85);wide(G,24.875,12,35.125,12,35.125,14.3,36.8,14.3);via(G,35.125,14.3);
wide(V,28.48,5.905,28.48,4.1,31.52,4.1,31.52,5.905);wide(V,31.52,4.1,31.52,2.2,32.82,.9,37,.9,39,2.9,39,9);via(V,39,9);
passive('C2',41,11,V,G,'','C');wide(V,39,9,39,10,40,11);wide(G,42,11,42,13.1,40.8,14.3,40.8,16.05);via(G,40.8,14.3);
back(G,35.125,14.3,40.8,14.3);back(V,39,9,46,9,50,13,50,17);back(V,39,9,23,9,19,13);via(V,19,13);
// Low-side thermistor, a filtered negative slope at pin 4.
body('RT1',5,23.95,'NT',2,1.25,.7,'NTC');pad('RT1.1',4,23.95,G,.9,1.1);pad('RT1.2',6,23.95,S,.9,1.1);passive('R1',13,17.5,V,S,'123');passive('C3',19,24,S,G,'','C');
top(S,6,23.95,9,20.95,14,20.95,18,20.95,23.7,20.95);top(S,14,17.5,14,20.95);top(S,18,20.95,18,24);
top(G,4,23.95,4,22);via(G,4,22);top(G,20,24,20,22.5);via(G,20,22.5);
back(G,4,22,6,20,20,20,24,20,26,20,28,20,29.425,20,35.125,14.3);back(G,20,20,20,22.5);back(G,26,20,26,31);via(G,26,31);
wide(V,12,17.5,12,16,13.5,14.5,17.5,14.5,19,13);wide(V,19,13,19,15,20.5,16.5,22,16.5,22,18.1,22.95,19.05,23.7,19.05);
// TLV7011 DBV. Viewed from above, rotated 180 degrees, pin 1 lower right.
body('U1',25,20,'IC',1.65,2.95,1.15,'U1');
for(const [i,x,y,n] of [[1,26.3,19.05,O],[2,26.3,20,G],[3,26.3,20.95,T],[4,23.7,20.95,S],[5,23.7,19.05,V]])pad('U1.'+i,x,y,n,1.1,.6);
passive('C1',23,16.5,V,G,'','C');wide(G,24,16.5,24,15);via(G,24,15);back(G,24,15,24,20);top(G,26.3,20,28,20);via(G,28,20);
// Non-inverting input. 10 k trimmer between fixed limits, 180 k positive feedback.
// 3313J. Wiper above, 3 on left, 1 on right. Moving toward terminal 3 lowers SET and raises the trip temperature.
body('RV1',35,32.45,'TRIM',3.4,3.2,1.55,'RV1');pad('RV1.3',33.85,31,'ADJ_L',1.1,1.6);pad('RV1.2',35,33.9,T,1.6,1.6);pad('RV1.1',36.15,31,'ADJ_H',1.1,1.6);
passive('R4',41,31,'ADJ_H',V,'203');passive('R5',29,31,G,'ADJ_L','682');passive('R6',32,24,T,O,'184');
top('ADJ_L',30,31,33.85,31);top('ADJ_H',36.15,31,40,31);top(G,26,31,28,31);top(V,42,31,44,31);via(V,44,31);
top(T,26.3,20.95,27.95,20.95,31,24,35,28);wire(T,1,.2,35,28,35,33.9);
top(O,33,24,33,19.05);top(O,26.3,19.05,33,19.05,34.7,19.05,35.8,17.95);
// Gate and pulldown. AO3400A, 1 G upper left, 2 S lower left, 3 D right.
passive('R7',36.8,17.95,O,'GATE','331');passive('R8',37.8,14.3,G,'GATE','104');
body('Q1',42,17,'IC',1.5,2.94,1.1,'Q1');pad('Q1.1',40.8,17.95,'GATE',1.35,.8);pad('Q1.2',40.8,16.05,G,1.35,.8);pad('Q1.3',43.2,17,F,1.35,.8);
top('GATE',37.8,17.95,38.8,17.95,40.8,17.95);top('GATE',38.8,14.3,38.8,17.95);
// Two exposed wire lands for the 5 V fan. Schottky and indicator across the fan.
pad('J2.1',50,25,V,3.2,2.8);pad('J2.2',50,20,F,3.2,2.8);pad('D2.K',45,24.4,V,2.3,2);pad('D2.A',45,20.6,F,2.3,2);body('D2',45,22.5,'SMA',2.65,4.6,2.1,'K');
passive('R9',40,25,A,V,'152');passive('D1',40,21,A,F,'','D',['A','K']);top(A,39,25,39,21);
wide(F,43.2,17,43.2,18.8,45,20.6,45.6,20,50,20);top(F,41,21,44.6,21,45,20.6);
wide(V,41,25,44.4,25,45,24.4,45.6,25,50,25);back(V,50,17,50,23,44,29,44,31);via(V,50,23);wide(V,50,23,50,25);
for(const l of [[13,3.8,'USB-C  5V',1.1],[22,9.6,'R2'],[36.2,9.6,'R3'],[43.5,10.6,'C2'],[2.9,25.5,'RT1'],[11.6,18.8,'R1'],[17.9,25.3,'C3'],[20.5,16,'C1',.82],[23.9,22.55,'U1'],[26.1,17.6,'1',.75],[27.8,32.5,'R5'],[39.9,32.5,'R4'],[33.6,36.1,'RV1'],[30.9,25.35,'R6'],[35,19.2,'R7'],[36.6,12.5,'R8',.85],[41.1,18.8,'Q1'],[38.6,26.3,'R9'],[38.55,22.4,'+ D1',.82],[42.9,27,'D2 K',.9],[48.4,27.2,'FAN +',.9],[48.4,17.25,'FAN -',.9],[11.8,30.3,'FAR BRIDGE',1.38],[12.3,27.6,'FB-02C  /  5V',.95]])label(...l);
silk.push([11,33,23,33,20.5,36,13.5,36,11,33],[13.5,36,15.25,33,17,36,18.75,33,20.5,36]);
module.exports={outline,holes,pads,traces,vias,labels,silk,bodies};



