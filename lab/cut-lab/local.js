'use strict';
/* Decode and measure user-selected clips entirely in the current tab. No upload or persistent media storage. */
function localPair(prev,cur,fields,id){
 let delta=0;
 for(let cy=0;cy<12;cy++)for(let cx=0;cx<16;cx++){
  const left=cx*8,top=cy*8,p=(id*192+cy*16+cx)*5;
  let avg=0,ss=0,score=0;
  for(let y=top;y<top+8;y++)for(let x=left;x<left+8;x++){
   const j=y*128+x,a=cur[j];avg+=a;ss+=a*a;if(prev)score+=Math.abs(a-prev[j]);
  }
  let sd=Math.sqrt(Math.max(0,ss/64-(avg/64)**2));delta+=score;
  fields[p+2]=Math.round(score/64);fields[p+3]=Math.round(avg/64);fields[p+4]=Math.round(sd);
  if(!prev||sd<4||score<100)continue;
  let best=score,dx=0,dy=0;
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
   if(!x&&!y||left+x<0||left+x>120||top+y<0||top+y>88)continue;
   let cost=(x*x+y*y)*8,delta=y*128+x;
   for(let row=top;row<top+8&&cost<best;row++){
    let j=row*128+left;
    for(let i=0;i<8;i++)cost+=Math.abs(cur[j+i]-prev[j+i+delta]);
   }
   if(cost<best){best=cost;dx=-x;dy=-y}
  }
  if(best<.92*score){fields[p]=dx*16;fields[p+1]=dy*16}
 }
 return delta/12288;
}
function localWait(v,what,signal){
 return new Promise((ok,bad)=>{
  function finish(e){
   clearTimeout(t);signal.removeEventListener('abort',stop);v.removeEventListener(what,done);v.removeEventListener('error',stop);
   if(e)bad(e);else ok()
  }
  function stop(){finish(Error(signal.aborted?'Cancelled':'Cannot read this video. Try an H.264 MP4.'))}
  function done(){finish()}
  const t=setTimeout(stop,10000);
  signal.addEventListener('abort',stop,{once:true});v.addEventListener(what,done,{once:true});v.addEventListener('error',stop,{once:true});
 });
}
async function localMovie(files,ac,signal,report){
 let images=[],wave=[],events=[],origins=[],changes=[],flow=new Uint8Array(288*960),n=0;
 let sampleRate=24000,channels=[new Float32Array(288000),new Float32Array(288000)],sound=false,missing=0;
 const small=document.createElement('canvas');small.width=128;small.height=96;
 const t=small.getContext('2d',{willReadFrequently:true});
 for(let file of files){
  const url=URL.createObjectURL(file),v=document.createElement('video');
  v.preload='auto';v.playsInline=true;v.muted=true;
  try{
   report('Opening '+file.name+'…',0);
   let ready=localWait(v,'loadeddata',signal);v.src=url;v.load();await ready;
   if(!Number.isFinite(v.duration)||!v.videoWidth)throw Error('Unknown clip length. Try another video.');
   let length=Math.floor(Math.min(v.duration,12/files.length)*24);
   if(length<(files.length===1?8:3))throw Error('Clip too short. Try one second or more.');
   const start=n,factor=Math.min(384/v.videoWidth,288/v.videoHeight),w=Math.round(v.videoWidth*factor),h=Math.round(v.videoHeight*factor);
   let prev=null;
   for(let j=0;j<length;j++){
    if(signal.aborted)throw Error('Cancelled');
    if(j>0){
     const sought=localWait(v,'seeked',signal);v.currentTime=j/24;await sought;
    }
    let frame=document.createElement('canvas');frame.width=384;frame.height=288;
    const c=frame.getContext('2d',{alpha:false});c.fillStyle='black';c.fillRect(0,0,384,288);c.drawImage(v,(384-w)>>1,(288-h)>>1,w,h);
    t.drawImage(frame,0,0,128,96);let rgb=t.getImageData(0,0,128,96).data,grey=new Uint8Array(12288);
    for(let px=0;px<12288;px++)grey[px]=(rgb[px*4]*77+rgb[px*4+1]*150+rgb[px*4+2]*29)>>8;
    changes.push(localPair(prev,grey,flow,n));prev=grey;images.push(frame);n++;
    if(j%3===0)report('Reading '+file.name+'   /   '+Math.round((j+1)*100/length)+'%',(origins.length+(j+1)/length)/files.length);
   }
   origins.push({name:file.name,bytes:file.size,duration:v.duration,width:v.videoWidth,height:v.videoHeight,sampledFrames:length,sampleRate:24});
   if(ac&&file.size<64000000&&v.duration<150){
    report('Reading sound…',null);
    try{
     const audio=await ac.decodeAudioData(await file.arrayBuffer());
     for(let c=0;c<2;c++){
      let channel=audio.getChannelData(Math.min(c,audio.numberOfChannels-1));
      for(let j=0;j<length*1000;j++){
       const pos=j*audio.sampleRate/sampleRate,floor=pos|0,f=pos-floor;
       channels[c][start*1000+j]=(channel[floor]||0)*(1-f)+(channel[floor+1]||0)*f;
      }
     }
     sound=true;
    }catch{missing++}
   }else missing++;
  }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
 }
 if(signal.aborted)throw Error('Cancelled');
 let point=origins[0].sampledFrames;
 if(files.length===1){
  let margin=Math.max(3,Math.min(Math.floor(n/4),24));point=Math.floor(n/2);
  for(let k=margin;k<n-margin;k++)if(changes[k]>changes[point])point=k;
  let emergency=changes[point]<5;
  if(emergency)point=Math.floor(n/2);
  origins[0].boundary=emergency?'midpoint':'peak brightness change';
 }
 // Two sources have independent handles. One continuous clip uses a slip across the proposed splice.
 for(let k=0;k<2;k++){
  const left=k?point:0,len=k?n-point:point;
  let pre=0,post=0;
  if(files.length===1){
   if(k)pre=Math.min(12,point-1);
   else post=Math.min(12,n-point-1);
  }
  let start=files.length===1?left:0;
  const name=files[Math.min(k,files.length-1)].name;
  events.push({at:left,frames:len,offset:left-pre,pre,post,src:Array.from({length:pre+len+post},(_,j)=>start+j-pre),sourceFPS:24,title:name,clip:name,mirror:false,year:''});
 }
 // For a single continuous source a pure roll is a no-op. Remove equal handles to create a reversible jump cut with a real-time bed.
 if(files.length===1){
  let gap=Math.min(12,Math.floor(Math.min(point,n-point)/3));
  const A=events[0],B=events[1];
  A.frames-=gap;A.post=gap;A.src=A.src.slice(0,point);
  B.at-=gap;B.frames-=gap;B.pre=gap;B.offset=point;B.src=Array.from({length:n-point},(_,j)=>point+j);
  origins[0].omittedFrames=gap*2;origins[0].selectedBoundary=point;
  for(let c of channels)c.copyWithin((point-gap)*1000,(point+gap)*1000);
  n-=gap*2;
 }else{
  // Preserve head/tail handles from both excerpts. Keep the first cut away from either physical clip end.
  const A=events[0],B=events[1],handle=Math.min(12,Math.floor(Math.min(A.frames,B.frames)/4));
  A.frames-=handle;A.post=handle;
  B.at-=handle;B.frames-=handle;B.pre=handle;
  for(let c of channels)c.copyWithin((point-handle)*1000,(point+handle)*1000);
  n-=2*handle;
 }
 let buffer=null;
 if(sound){
  buffer=new AudioBuffer({numberOfChannels:2,length:n*1000,sampleRate});
  for(let c=0;c<2;c++)buffer.copyToChannel(channels[c].subarray(0,n*1000),c);
 }
 let high=.0001;for(let j=0;j<n;j++){
  let p=0;for(let a of channels)for(let v=j*1000;v<(j+1)*1000;v++)p=Math.max(p,Math.abs(a[v]));
  high=Math.max(high,p);wave.push(p);
 }
 wave=wave.map(x=>Math.round(255*Math.sqrt(x/high)));
 const audio=missing?'No audio for '+missing+' input'+(missing>1?'s.':'.')+' Try a short MP4 with AAC.':'Local mix cut at the original picture boundary.';
 const note=files.length===1?'Study skips '+origins[0].omittedFrames+' frames around the '+origins[0].boundary+'.':'Using '+events[0].post+' frames of trim on each side.';
 return {name:files.length>1?'Two clips':files[0].name,events,local:true,fps:24,frames:n,images,origins,wave,flow,buffer,audio,note:note+(missing?' '+audio:'')};
}
